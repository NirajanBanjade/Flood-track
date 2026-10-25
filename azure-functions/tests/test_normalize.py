import json
from pathlib import Path

from transform.normalize import normalize_noaa, normalize_nws, normalize_usgs

FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "usgs_latest.json").read_text())


def test_parses_and_rejects_malformed():
    rows = normalize_usgs(FIXTURE)
    assert len(rows) == 1
    assert rows[0]["observed_at"].endswith("+00:00")
    assert rows[0]["unit"] == "ft"


def test_replay_is_stable():
    # Replaying the same batch 3x must produce identical keys (MERGE dedupes in SQL).
    keys = [{(r["station_id"], r["parameter_code"], r["observed_at"]) for r in normalize_usgs(FIXTURE)} for _ in range(3)]
    assert keys[0] == keys[1] == keys[2]


def test_normalizes_noaa_forecast():
    raw = {"WMBT2": {"stageflow": {"forecast": {"issuedTime": "2026-10-18T13:36:00Z", "data": [
        {"validTime": "2026-10-18T14:00:00Z", "primary": 3.5, "secondary": 0.006}
    ]}}}}
    rows = normalize_noaa(raw)
    assert [(r["parameter_code"], r["value"]) for r in rows] == [("00065", 3.5), ("00060", 6.0)]


def test_normalizes_nws_contract():
    raw = {"features": [{"properties": {"id": "alert-1", "event": "Flood Warning", "severity": "Severe",
        "areaDesc": "Hays, TX; Travis, TX", "sent": "2026-10-18T10:00:00Z", "onset": "2026-10-18T10:00:00Z",
        "expires": "2026-10-18T12:00:00Z"}}]}
    row = normalize_nws(raw)[0]
    assert row["official_alert_id"] == "alert-1"
    assert row["counties"] == ["Hays", "Travis"]
