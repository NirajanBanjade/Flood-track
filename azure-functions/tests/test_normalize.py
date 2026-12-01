import json
from datetime import datetime
from pathlib import Path

from storage.sql_read import _iso_utc
from transform.normalize import (
    normalize_noaa,
    normalize_noaa_impacts,
    normalize_noaa_thresholds,
    normalize_nws,
    normalize_usgs,
)

FIXTURE = json.loads(
    (Path(__file__).parent / "fixtures" / "usgs_latest.json").read_text()
)


def test_parses_and_rejects_malformed():
    rows = normalize_usgs(FIXTURE)
    assert len(rows) == 1
    assert rows[0]["observed_at"].endswith("+00:00")
    assert rows[0]["unit"] == "ft"


def test_replay_is_stable():
    # Replaying the same batch 3x must produce identical keys (MERGE dedupes in SQL).
    keys = [
        {
            (r["station_id"], r["parameter_code"], r["observed_at"])
            for r in normalize_usgs(FIXTURE)
        }
        for _ in range(3)
    ]
    assert keys[0] == keys[1] == keys[2]


def test_normalizes_noaa_forecast():
    raw = {
        "WMBT2": {
            "stageflow": {
                "forecast": {
                    "issuedTime": "2026-10-18T13:36:00Z",
                    "data": [
                        {
                            "validTime": "2026-10-18T14:00:00Z",
                            "primary": 3.5,
                            "secondary": 0.006,
                        }
                    ],
                }
            }
        }
    }
    rows = normalize_noaa(raw)
    assert [(r["parameter_code"], r["value"]) for r in rows] == [
        ("00065", 3.5),
        ("00060", 6.0),
    ]


def test_normalizes_noaa_thresholds_and_impacts():
    raw = {
        "WMBT2": {
            "gauge": {
                "flood": {
                    "categories": {
                        "action": {"stage": 10},
                        "minor": {"stage": 13},
                        "moderate": {"stage": 17},
                        "major": {"stage": 26},
                    },
                    "impacts": [{"stage": 13, "statement": "Low crossings flood."}],
                }
            }
        }
    }
    assert normalize_noaa_thresholds(raw) == [
        {
            "gauge_id": "WMBT2",
            "action_stage": 10.0,
            "minor_stage": 13.0,
            "moderate_stage": 17.0,
            "major_stage": 26.0,
        }
    ]
    impacts = normalize_noaa_impacts(raw)
    assert impacts[0]["stage"] == 13.0
    assert impacts[0]["statement"] == "Low crossings flood."


def test_normalizes_nws_contract():
    raw = {
        "features": [
            {
                "properties": {
                    "id": "alert-1",
                    "event": "Flood Warning",
                    "severity": "Severe",
                    "areaDesc": "Hays, TX; Travis, TX",
                    "sent": "2026-10-18T10:00:00Z",
                    "onset": "2026-10-18T10:00:00Z",
                    "expires": "2026-10-18T12:00:00Z",
                }
            }
        ]
    }
    row = normalize_nws(raw)[0]
    assert row["official_alert_id"] == "alert-1"
    assert row["counties"] == ["Hays", "Travis"]


def test_sql_datetimes_are_explicit_utc():
    assert _iso_utc(datetime(2026, 12, 1, 16, 45)) == "2026-12-01T16:45:00Z"  # noqa: DTZ001
