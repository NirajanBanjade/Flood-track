"""Idempotent writes to Azure SQL. Replaying a batch must not create duplicates."""

import json
import os


def _conn():
    # PLACEHOLDER: Azure SQL — set AZURE_SQL_CONNECTION_STRING
    cs = os.environ.get("AZURE_SQL_CONNECTION_STRING")
    if not cs:
        return None
    import pyodbc

    return pyodbc.connect(cs)


MERGE_OBS = """
MERGE observations AS t
USING (VALUES (?, ?, ?, ?, ?, ?, ?, SYSUTCDATETIME())) AS s(station_id, parameter_code, observed_at, source, value, unit, quality_code, ingested_at)
ON t.station_id = s.station_id AND t.parameter_code = s.parameter_code AND t.observed_at = s.observed_at AND t.source = s.source
WHEN MATCHED AND (t.value <> s.value OR t.quality_code <> s.quality_code) THEN UPDATE SET value = s.value, quality_code = s.quality_code, ingested_at = s.ingested_at
WHEN NOT MATCHED THEN INSERT (station_id, parameter_code, observed_at, source, value, unit, quality_code, ingested_at)
VALUES (s.station_id, s.parameter_code, s.observed_at, s.source, s.value, s.unit, s.quality_code, s.ingested_at);
"""


def upsert_observations(rows: list[dict]) -> int:
    if not rows:
        return 0
    c = _conn()
    if c is None:
        raise RuntimeError("AZURE_SQL_CONNECTION_STRING is not configured")
    try:
        with c:
            cur = c.cursor()
            for r in rows:
                cur.execute(
                    MERGE_OBS,
                    r["station_id"],
                    r["parameter_code"],
                    r["observed_at"],
                    r["source"],
                    r["value"],
                    r["unit"],
                    r["quality_code"],
                )
        return len(rows)
    finally:
        c.close()


def upsert_forecasts(rows: list[dict]) -> int:
    sql = """MERGE forecasts AS t USING (VALUES (?, ?, ?, ?, ?, ?, ?)) AS s
    (gauge_id, parameter_code, issued_at, valid_at, value, unit, source_url)
    ON t.gauge_id=s.gauge_id AND t.parameter_code=s.parameter_code AND t.issued_at=s.issued_at AND t.valid_at=s.valid_at
    WHEN MATCHED THEN UPDATE SET value=s.value, unit=s.unit, source_url=s.source_url
    WHEN NOT MATCHED THEN INSERT (gauge_id,parameter_code,issued_at,valid_at,value,unit,source_url)
    VALUES (s.gauge_id,s.parameter_code,s.issued_at,s.valid_at,s.value,s.unit,s.source_url);"""
    return _write(
        rows,
        sql,
        (
            "gauge_id",
            "parameter_code",
            "issued_at",
            "valid_at",
            "value",
            "unit",
            "source_url",
        ),
    )


def upsert_flood_thresholds(rows: list[dict]) -> int:
    sql = """UPDATE station_links SET action_stage=?,minor_stage=?,moderate_stage=?,major_stage=?
      WHERE noaa_gauge_id=? AND verified=1;"""
    if not rows:
        return 0
    c = _conn()
    if c is None:
        raise RuntimeError("AZURE_SQL_CONNECTION_STRING is not configured")
    try:
        with c:
            cur = c.cursor()
            for row in rows:
                cur.execute(
                    sql,
                    row["action_stage"],
                    row["minor_stage"],
                    row["moderate_stage"],
                    row["major_stage"],
                    row["gauge_id"],
                )
        return len(rows)
    finally:
        c.close()


def upsert_flood_impacts(rows: list[dict]) -> int:
    sql = """MERGE flood_impacts AS t USING (VALUES (?, ?, ?, ?)) AS s(gauge_id,stage,statement,source_url)
      ON t.gauge_id=s.gauge_id AND t.stage=s.stage
      WHEN MATCHED THEN UPDATE SET statement=s.statement,source_url=s.source_url,updated_at=SYSUTCDATETIME()
      WHEN NOT MATCHED THEN INSERT(gauge_id,stage,statement,source_url,updated_at)
      VALUES(s.gauge_id,s.stage,s.statement,s.source_url,SYSUTCDATETIME());"""
    return _write(rows, sql, ("gauge_id", "stage", "statement", "source_url"))


def upsert_alerts(rows: list[dict]) -> int:
    sql = """MERGE alerts AS t USING (VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)) AS s
    (official_alert_id,event,severity,headline,description,area_desc,counties,sent,onset,expires)
    ON t.official_alert_id=s.official_alert_id
    WHEN MATCHED THEN UPDATE SET event=s.event,severity=s.severity,headline=s.headline,description=s.description,
      area_desc=s.area_desc,counties=s.counties,sent=s.sent,onset=s.onset,expires=s.expires
    WHEN NOT MATCHED THEN INSERT (official_alert_id,event,severity,headline,description,area_desc,counties,sent,onset,expires,source_url)
      VALUES (s.official_alert_id,s.event,s.severity,s.headline,s.description,s.area_desc,s.counties,s.sent,s.onset,s.expires,
      CONCAT('https://api.weather.gov/alerts/',s.official_alert_id));"""
    cooked = [{**r, "counties": json.dumps(r["counties"])} for r in rows]
    return _write(
        cooked,
        sql,
        (
            "official_alert_id",
            "event",
            "severity",
            "headline",
            "description",
            "area_desc",
            "counties",
            "sent",
            "onset",
            "expires",
        ),
    )


def _write(rows, sql, fields):
    if not rows:
        return 0
    c = _conn()
    if c is None:
        raise RuntimeError("AZURE_SQL_CONNECTION_STRING is not configured")
    try:
        with c:
            cur = c.cursor()
            for row in rows:
                cur.execute(sql, *(row[field] for field in fields))
        return len(rows)
    finally:
        c.close()


def cleanup_expired() -> dict[str, int]:
    c = _conn()
    if c is None:
        raise RuntimeError("AZURE_SQL_CONNECTION_STRING is not configured")
    counts = {}
    try:
        with c:
            cur = c.cursor()
            for table, predicate in (
                ("observations", "observed_at < DATEADD(day,-365,SYSUTCDATETIME())"),
                (
                    "forecasts",
                    "valid_at < SYSUTCDATETIME() OR issued_at < DATEADD(hour,-24,SYSUTCDATETIME())",
                ),
                ("alerts", "expires < SYSUTCDATETIME()"),
                ("ingestion_runs", "started_at < DATEADD(day,-7,SYSUTCDATETIME())"),
            ):
                cur.execute(f"DELETE FROM {table} WHERE {predicate}")
                counts[table] = cur.rowcount
        return counts
    finally:
        c.close()


def record_run(run_id, source, started, finished, fetched, inserted, status, err):
    c = _conn()
    if c is None:
        return
    with c:
        c.cursor().execute(
            "INSERT INTO ingestion_runs VALUES (?,?,?,?,?,?,?,?)",
            run_id,
            source,
            started,
            finished,
            fetched,
            inserted,
            status,
            err,
        )
