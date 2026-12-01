"""Validate and normalize provider payloads to UTC database rows."""

from datetime import datetime, timezone

UNITS = {"00065": "ft", "00060": "ft3/s"}


def _utc(ts: str) -> str:
    return (
        datetime.fromisoformat(ts.replace("Z", "+00:00"))
        .astimezone(timezone.utc)
        .isoformat()
    )


def normalize_usgs(raw: dict) -> list[dict]:
    rows = []
    for f in raw.get("features", []):
        p = f.get("properties", {})
        code, ts, val = p.get("parameter_code"), p.get("time"), p.get("value")
        if code not in UNITS or ts is None or val is None:
            continue  # reject malformed
        rows.append(
            {
                "station_id": f"usgs-{p['monitoring_location_id'].removeprefix('USGS-')}",
                "parameter_code": code,
                "observed_at": _utc(ts),
                "source": "USGS",
                "value": float(val),
                "unit": p.get("unit_of_measure") or UNITS[code],
                "quality_code": "A" if p.get("approval_status") == "Approved" else "P",
            }
        )
    return rows


def normalize_noaa(raw: dict) -> list[dict]:
    """Normalize the mapping returned by ``fetch_forecasts``.

    Each gauge payload contains a forecast with primary stage (feet) and,
    where available, secondary flow (kcfs). Store both as the same domain
    parameter codes used by USGS; kcfs is converted to ft3/s.
    """
    rows = []
    for gauge_id, payload in raw.items():
        forecast = payload.get("stageflow", {}).get("forecast") or {}
        issued = forecast.get("issuedTime")
        if not issued:
            continue
        for point in forecast.get("data") or []:
            valid = point.get("validTime")
            if not valid:
                continue
            if point.get("primary") is not None:
                rows.append(
                    {
                        "gauge_id": gauge_id,
                        "parameter_code": "00065",
                        "issued_at": _utc(issued),
                        "valid_at": _utc(valid),
                        "value": float(point["primary"]),
                        "unit": "ft",
                        "source_url": f"https://water.noaa.gov/gauges/{gauge_id.lower()}",
                    }
                )
            if point.get("secondary") is not None:
                rows.append(
                    {
                        "gauge_id": gauge_id,
                        "parameter_code": "00060",
                        "issued_at": _utc(issued),
                        "valid_at": _utc(valid),
                        "value": float(point["secondary"]) * 1000,
                        "unit": "ft3/s",
                        "source_url": f"https://water.noaa.gov/gauges/{gauge_id.lower()}",
                    }
                )
    return rows


def normalize_noaa_thresholds(raw: dict) -> list[dict]:
    """Extract official flood-category stages from NWPS gauge metadata."""
    rows = []
    for gauge_id, payload in raw.items():
        categories = (payload.get("gauge") or {}).get("flood", {}).get(
            "categories"
        ) or {}

        rows.append(
            {
                "gauge_id": gauge_id,
                "action_stage": _category_stage(categories, "action"),
                "minor_stage": _category_stage(categories, "minor"),
                "moderate_stage": _category_stage(categories, "moderate"),
                "major_stage": _category_stage(categories, "major"),
            }
        )
    return rows


def _category_stage(categories: dict, category: str):
    value = (categories.get(category) or {}).get("stage")
    return float(value) if value is not None else None


def normalize_noaa_impacts(raw: dict) -> list[dict]:
    """Extract stage-specific official impact statements from NWPS metadata."""
    rows = []
    for gauge_id, payload in raw.items():
        impacts = (payload.get("gauge") or {}).get("flood", {}).get("impacts") or []
        for impact in impacts:
            stage, statement = (
                impact.get("stage"),
                (impact.get("statement") or "").strip(),
            )
            if stage is None or not statement:
                continue
            rows.append(
                {
                    "gauge_id": gauge_id,
                    "stage": float(stage),
                    "statement": statement,
                    "source_url": f"https://water.noaa.gov/gauges/{gauge_id.lower()}",
                }
            )
    return rows


def normalize_nws(raw: dict) -> list[dict]:
    out = []
    for f in raw.get("features", []):
        p = f.get("properties", {})
        if not p.get("id") or not p.get("expires"):
            continue
        counties = []
        for part in (p.get("areaDesc") or "").split(";"):
            county = part.strip().removesuffix(", TX").strip()
            if county:
                counties.append(county)
        out.append(
            {
                "official_alert_id": p["id"],
                "event": p.get("event") or "Flood alert",
                "severity": p.get("severity") or "Unknown",
                "headline": p.get("headline") or "",
                "description": p.get("description") or "",
                "area_desc": p.get("areaDesc") or "",
                "counties": counties,
                "sent": _utc(p["sent"]) if p.get("sent") else None,
                "onset": _utc(p["onset"]) if p.get("onset") else None,
                "expires": _utc(p["expires"]),
                "source_url": f"https://api.weather.gov/alerts/{p['id']}",
            }
        )
    return out
