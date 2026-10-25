import os

from .http import get_json


def fetch_alerts():
    # PLACEHOLDER: descriptive User-Agent required by NWS
    ua = os.environ.get("NWS_USER_AGENT", "FloodTrack (contact-placeholder@example.com)")
    return get_json(
        "https://api.weather.gov/alerts/active",
        {"User-Agent": ua, "Accept": "application/geo+json"},
        {"area": "TX", "event": "Flood Warning,Flood Watch,Flood Advisory,Flash Flood Warning"},
    )
