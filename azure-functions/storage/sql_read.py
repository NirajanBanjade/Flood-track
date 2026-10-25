"""Read models for the public Functions API."""
import json
from datetime import datetime, timezone

from .sql_upsert import _conn


def _dicts(cursor):
    names = [c[0] for c in cursor.description]
    return [dict(zip(names, row, strict=True)) for row in cursor.fetchall()]


def list_stations(query=None):
    c = _conn()
    if c is None:
        raise RuntimeError("database is not configured")
    sql = """SELECT s.*, CASE WHEN l.verified=1 THEN CAST(1 AS bit) ELSE CAST(0 AS bit) END has_verified_forecast,
      x.last_observed_at
      FROM stations s
      LEFT JOIN station_links l ON l.usgs_station_id=s.station_id AND l.verified=1
      OUTER APPLY (SELECT MAX(observed_at) last_observed_at FROM observations o WHERE o.station_id=s.station_id) x
      WHERE s.active=1"""
    args = []
    if query:
        sql += " AND (s.name LIKE ? OR s.river LIKE ? OR s.county LIKE ? OR s.source_station_id LIKE ?)"
        args = [f"%{query}%"] * 4
    sql += " ORDER BY s.name"
    try:
        cur = c.cursor().execute(sql, *args)
        rows = _dicts(cur)
        for row in rows:
            row["supported_parameters"] = row["supported_parameters"].split(",")
            row["active"] = bool(row["active"])
            row["has_verified_forecast"] = bool(row["has_verified_forecast"])
            row["latest"] = latest_readings(c, row["station_id"])
            row["fetched_at"] = datetime.now(timezone.utc).isoformat()
            row.update(analyze(c, row))
        return rows
    finally:
        c.close()


def get_station(station_id):
    rows = list_stations()
    return next((row for row in rows if row["station_id"] == station_id), None)


def latest_readings(c, station_id):
    cur = c.cursor().execute("""SELECT parameter_code,observed_at,value,unit,quality_code,source,ingested_at FROM
      (SELECT *,ROW_NUMBER() OVER(PARTITION BY parameter_code ORDER BY observed_at DESC) rn FROM observations WHERE station_id=?) q
      WHERE rn=1 ORDER BY parameter_code""", station_id)
    return [{"parameter_code": r[0], "observation": {"station_id": station_id, "parameter_code": r[0], "observed_at": r[1],
             "value": r[2], "unit": r[3], "quality_code": r[4], "source": r[5], "ingested_at": r[6]}} for r in cur.fetchall()]


def analyze(c, station):
    last_observed_at = station["last_observed_at"]
    if not last_observed_at:
        return {"status": "unavailable", "trend": "unknown", "change_1h": None, "change_6h": None, "min_24h": None, "max_24h": None}
    age = (datetime.now(timezone.utc) - last_observed_at.replace(tzinfo=timezone.utc)).total_seconds() / 60
    if age > 24 * 60:
        return {"status": "unavailable", "trend": "unknown"}
    if age > 60:
        return {"status": "stale", "trend": "unknown"}
    points = c.cursor().execute("""SELECT observed_at,value FROM observations WHERE station_id=? AND parameter_code='00065'
      AND observed_at>=DATEADD(hour,-24,SYSUTCDATETIME()) ORDER BY observed_at""", station["station_id"]).fetchall()
    if not points:
        return {"status": "normal", "trend": "unknown"}
    latest_at, latest = points[-1]
    def change(hours):
        cutoff = latest_at.timestamp() - hours * 3600
        prior = min(points, key=lambda p: abs(p[0].timestamp() - cutoff))
        return round(latest - prior[1], 2)
    change_1h, change_6h = change(1), change(6)
    trend = "rising" if change_1h >= 0.25 else "falling" if change_1h <= -0.25 else "steady"
    active = c.cursor().execute("""SELECT TOP 1 event FROM alerts WHERE expires>SYSUTCDATETIME()
      AND counties LIKE ? ORDER BY CASE WHEN event LIKE '%Warning%' THEN 0 ELSE 1 END""", f'%"{station["county"]}"%').fetchone()
    status = "normal"
    if active:
        status = "official_warning" if "Warning" in active[0] else "official_watch"
    elif trend == "rising":
        status = "rising"
    threshold = c.cursor().execute("SELECT minor_stage FROM station_links WHERE usgs_station_id=? AND verified=1", station["station_id"]).fetchone()
    if threshold and threshold[0] is not None and latest >= threshold[0]:
        status = "official_warning"
    return {"status": status, "trend": trend, "latest_stage": latest, "change_1h": change_1h, "change_6h": change_6h,
            "min_24h": min(p[1] for p in points), "max_24h": max(p[1] for p in points),
            "minor_flood_stage": threshold[0] if threshold else None}


def observations(station_id, parameter):
    c = _conn()
    try:
        cur = c.cursor().execute("""SELECT station_id,parameter_code,observed_at,value,unit,quality_code,source,ingested_at
          FROM observations WHERE station_id=? AND parameter_code=? AND observed_at>=DATEADD(hour,-24,SYSUTCDATETIME())
          ORDER BY observed_at""", station_id, parameter)
        return _dicts(cur)
    finally:
        c.close()


def forecast(station_id, parameter):
    c = _conn()
    try:
        cur = c.cursor().execute("""SELECT TOP 1 l.noaa_gauge_id,f.issued_at,f.unit,f.source_url
          FROM station_links l JOIN forecasts f ON f.gauge_id=l.noaa_gauge_id
          WHERE l.usgs_station_id=? AND l.verified=1 AND f.parameter_code=? ORDER BY f.issued_at DESC""", station_id, parameter)
        head = cur.fetchone()
        if not head:
            return {"status": "unavailable", "reason": "No current verified NOAA forecast."}
        points = c.cursor().execute("""SELECT valid_at,value FROM forecasts WHERE gauge_id=? AND parameter_code=? AND issued_at=?
          AND valid_at>=SYSUTCDATETIME() ORDER BY valid_at""", head[0], parameter, head[1]).fetchall()
        return {"status": "available", "forecast": {"gauge_id": head[0], "parameter_code": parameter, "issued_at": head[1],
                "unit": head[2], "source_url": head[3], "points": [{"valid_at": p[0], "value": p[1]} for p in points]}}
    finally:
        c.close()


def alerts():
    c = _conn()
    try:
        rows = _dicts(c.cursor().execute("SELECT * FROM alerts WHERE expires>SYSUTCDATETIME() ORDER BY severity,sent DESC"))
        for row in rows:
            row["counties"] = json.loads(row["counties"] or "[]")
        return rows
    finally:
        c.close()


def health():
    c = _conn()
    try:
        runs = _dicts(c.cursor().execute("SELECT TOP 50 * FROM ingestion_runs ORDER BY started_at DESC"))
        providers = []
        for source, minutes in (("USGS", 15), ("NOAA", 30), ("NWS", 10)):
            mine = [r for r in runs if r["source"] == source]
            ok = [r for r in mine if r["status"] == "success"]
            providers.append({"source": source, "poll_interval_min": minutes, "last_success_at": ok[0]["finished_at"] if ok else None,
                              "success_rate_24h": len(ok) / len(mine) if mine else 0, "avg_duration_s": 0,
                              "records_24h": sum(r["inserted_count"] or 0 for r in mine), "stale": not ok})
        return {"generated_at": datetime.now(timezone.utc), "data_mode": "sql", "providers": providers, "runs": runs}
    finally:
        c.close()
