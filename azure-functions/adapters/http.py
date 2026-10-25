import time

import requests


def get_json(url: str, headers: dict | None = None, params: dict | None = None, attempts: int = 4, timeout: int = 15):
    """GET with timeout + exponential backoff on 429/5xx."""
    delay = 1.0
    for i in range(attempts):
        r = requests.get(url, headers=headers or {}, params=params, timeout=timeout)
        if r.ok:
            return r.json()
        if r.status_code != 429 and r.status_code < 500:
            r.raise_for_status()
        time.sleep(delay)
        delay *= 2
    r.raise_for_status()
