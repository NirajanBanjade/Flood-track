import logging

import requests
from config import VERIFIED_NOAA_LINKS

from .http import get_json

logger = logging.getLogger(__name__)


def fetch_forecasts():
    result = {}
    for lid in VERIFIED_NOAA_LINKS.values():
        try:
            stageflow = get_json(
                f"https://api.water.noaa.gov/nwps/v1/gauges/{lid}/stageflow"
            )
            gauge = get_json(f"https://api.water.noaa.gov/nwps/v1/gauges/{lid}")
        except requests.RequestException as exc:
            logger.warning("NOAA gauge unavailable: %s (%s)", lid, type(exc).__name__)
            continue
        result[lid] = {"stageflow": stageflow, "gauge": gauge}
    return result
