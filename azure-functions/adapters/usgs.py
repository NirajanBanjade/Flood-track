import os

from config import PILOT_SITES

from .http import get_json

BASE = "https://api.waterdata.usgs.gov/ogcapi/v0/collections/latest-continuous/items"


def fetch_latest():
    # PLACEHOLDER: API key — set USGS_API_KEY in app settings
    headers = {"X-Api-Key": os.environ["USGS_API_KEY"]} if os.environ.get("USGS_API_KEY") else {}
    ids = ",".join(f"USGS-{s}" for s in PILOT_SITES)
    return get_json(
        BASE,
        headers,
        {"monitoring_location_id": ids, "parameter_code": "00065,00060", "limit": 1000, "f": "json"},
    )
