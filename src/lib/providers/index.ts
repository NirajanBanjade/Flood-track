/**
 * Provider adapters (ingestion layer). In production, ingestion runs in
 * azure-functions/ on timers; these TS adapters document the same contracts
 * and can be used for on-demand fetches. Not wired into the UI yet.
 *
 * Each adapter: timeout, retry w/ backoff on 429/5xx, provider headers,
 * returns raw JSON (to be saved to Blob before normalization).
 */

export interface ProviderAdapter {
  name: "USGS" | "NOAA" | "NWS";
  pollIntervalMin: number;
  fetchRaw(params: Record<string, string>): Promise<unknown>;
}

async function fetchWithRetry(url: string, init: RequestInit, attempts = 3): Promise<unknown> {
  let delay = 500;
  for (let i = 0; i < attempts; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (res.ok) return await res.json();
      if (res.status !== 429 && res.status < 500)
        throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    } finally {
      clearTimeout(timer);
    }
    await new Promise((r) => setTimeout(r, delay));
    delay *= 2;
  }
  throw new Error(`Failed after ${attempts} attempts: ${url}`);
}

// USGS modern Water Data OGC API — https://api.waterdata.usgs.gov/docs/ogcapi
export const usgsAdapter: ProviderAdapter = {
  name: "USGS",
  pollIntervalMin: 15,
  async fetchRaw({ monitoringLocationId, parameterCode }) {
    // PLACEHOLDER: API key — set USGS_API_KEY (server-only)
    const key = process.env["USGS_API_KEY"] ?? "";
    const url = `https://api.waterdata.usgs.gov/ogcapi/v0/collections/latest-continuous/items?monitoring_location_id=USGS-${monitoringLocationId}&parameter_code=${parameterCode}&f=json`;
    return fetchWithRetry(url, { headers: key ? { "X-Api-Key": key } : {} });
  },
};

// NOAA NWPS — https://api.water.noaa.gov/nwps/v1/docs/
export const noaaAdapter: ProviderAdapter = {
  name: "NOAA",
  pollIntervalMin: 30,
  async fetchRaw({ gaugeId }) {
    return fetchWithRetry(`https://api.water.noaa.gov/nwps/v1/gauges/${gaugeId}/stageflow`, {});
  },
};

// NWS alerts — https://www.weather.gov/documentation/services-web-api
export const nwsAdapter: ProviderAdapter = {
  name: "NWS",
  pollIntervalMin: 10,
  async fetchRaw({ area = "TX" }) {
    // PLACEHOLDER: set NWS_USER_AGENT, e.g. "FloodTrack (you@example.com)"
    const ua = process.env["NWS_USER_AGENT"] ?? "FloodTrack (contact-placeholder@example.com)";
    return fetchWithRetry(
      `https://api.weather.gov/alerts/active?area=${area}&event=Flood%20Warning,Flood%20Watch,Flood%20Advisory,Flash%20Flood%20Warning`,
      {
        headers: { "User-Agent": ua, Accept: "application/geo+json" },
      },
    );
  },
};
