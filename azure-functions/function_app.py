"""FloodTrack Azure Functions app (Python v2 programming model).

Timer triggers = ingestion pollers. HTTP triggers = PRD section 7 API.
Flow: provider -> raw JSON in Blob -> validate/normalize -> MERGE into Azure SQL.
"""

import json
import logging
import uuid
from datetime import datetime, timezone

import azure.functions as func
from adapters import noaa, nws, usgs
from storage import sql_read
from storage.blob_raw import save_raw
from storage.sql_upsert import (
    cleanup_expired,
    record_run,
    upsert_alerts,
    upsert_flood_impacts,
    upsert_flood_thresholds,
    upsert_forecasts,
    upsert_observations,
)
from transform.normalize import (
    normalize_noaa,
    normalize_noaa_impacts,
    normalize_noaa_thresholds,
    normalize_nws,
    normalize_usgs,
)

app = func.FunctionApp()
logger = logging.getLogger(__name__)


def _run(source: str, fetch, normalize, upsert):
    run_id = f"{source.lower()}-{uuid.uuid4().hex[:8]}"
    started = datetime.now(timezone.utc)
    fetched = inserted = 0
    status, err = "success", None
    try:
        raw = fetch()
        save_raw(source, run_id, raw)  # retain original response first
        rows = normalize(raw)
        fetched = len(rows)
        inserted = upsert(rows)  # idempotent MERGE — replay safe
    except Exception as e:
        status, err = "failed", type(e).__name__
        logger.exception("ingestion failed: %s", source)
    finally:
        record_run(
            run_id,
            source,
            started,
            datetime.now(timezone.utc),
            fetched,
            inserted,
            status,
            err,
        )


@app.timer_trigger(schedule="0 */15 * * * *", arg_name="t", run_on_startup=False)
def poll_usgs(t: func.TimerRequest) -> None:
    _run("USGS", usgs.fetch_latest, normalize_usgs, upsert_observations)


@app.timer_trigger(schedule="0 */30 * * * *", arg_name="t", run_on_startup=False)
def poll_noaa(t: func.TimerRequest) -> None:
    run_id = f"noaa-{uuid.uuid4().hex[:8]}"
    started = datetime.now(timezone.utc)
    fetched = inserted = 0
    status, err = "success", None
    try:
        raw = noaa.fetch_forecasts()
        save_raw("NOAA", run_id, raw)
        forecasts = normalize_noaa(raw)
        thresholds = normalize_noaa_thresholds(raw)
        impacts = normalize_noaa_impacts(raw)
        fetched = len(forecasts) + len(thresholds) + len(impacts)
        inserted = upsert_forecasts(forecasts)
        inserted += upsert_flood_thresholds(thresholds)
        inserted += upsert_flood_impacts(impacts)
    except Exception as exc:
        status, err = "failed", type(exc).__name__
        logger.exception("ingestion failed: NOAA")
    finally:
        record_run(
            run_id,
            "NOAA",
            started,
            datetime.now(timezone.utc),
            fetched,
            inserted,
            status,
            err,
        )


@app.timer_trigger(schedule="0 */10 * * * *", arg_name="t", run_on_startup=False)
def poll_nws(t: func.TimerRequest) -> None:
    _run("NWS", nws.fetch_alerts, normalize_nws, upsert_alerts)


@app.timer_trigger(schedule="0 5 * * * *", arg_name="t", run_on_startup=False)
def cleanup_retention(t: func.TimerRequest) -> None:
    logger.info("retention cleanup: %s", cleanup_expired())


# ---- HTTP API (mirror of the TypeScript /api routes) ----------------------
def _json(body, status=200):
    return func.HttpResponse(
        json.dumps({"version": "v1", "data": body}, default=str),
        status_code=status,
        mimetype="application/json",
    )


@app.route(route="health", auth_level=func.AuthLevel.ANONYMOUS)
def health(req: func.HttpRequest) -> func.HttpResponse:
    return _json(sql_read.health())


@app.route(route="stations", auth_level=func.AuthLevel.ANONYMOUS)
def stations(req: func.HttpRequest) -> func.HttpResponse:
    return _json(sql_read.list_stations(req.params.get("query")))


@app.route(route="stations/{id}", auth_level=func.AuthLevel.ANONYMOUS)
def station(req: func.HttpRequest) -> func.HttpResponse:
    row = sql_read.get_station(req.route_params["id"])
    return _json(row, 200 if row else 404)


@app.route(route="stations/{id}/observations", auth_level=func.AuthLevel.ANONYMOUS)
def observations(req: func.HttpRequest) -> func.HttpResponse:
    window = req.params.get("window", "24h")
    if window not in ("24h", "7d"):
        return _json(
            {
                "code": "bad_window",
                "message": "window must be 24h or 7d",
                "source_data_status": "unknown",
            },
            400,
        )
    parameter = req.params.get("parameter", "00065")
    if parameter not in ("00065", "00060"):
        return _json(
            {"code": "bad_parameter", "message": "parameter must be 00065 or 00060"},
            400,
        )
    rows = sql_read.observations(req.route_params["id"], parameter, window)
    return _json(
        {
            "station_id": req.route_params["id"],
            "parameter": parameter,
            "window": window,
            "count": len(rows),
            "observations": rows,
        }
    )


@app.route(route="stations/{id}/forecast", auth_level=func.AuthLevel.ANONYMOUS)
def station_forecast(req: func.HttpRequest) -> func.HttpResponse:
    parameter = req.params.get("parameter", "00065")
    return _json(sql_read.forecast(req.route_params["id"], parameter))


@app.route(route="alerts", auth_level=func.AuthLevel.ANONYMOUS)
def alerts(req: func.HttpRequest) -> func.HttpResponse:
    return _json(sql_read.alerts())
