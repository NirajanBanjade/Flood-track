import type {
  ParameterCode,
  ProviderHealth,
  Provider,
  StationSummary,
  Station,
} from "../domain/types";
import { freshnessOf } from "../freshness";
import {
  generateAlerts,
  generateForecast,
  generateObservations,
  generateRuns,
  POLL_MIN,
} from "../mock/generate";
import {
  MOCK_FLOOD_IMPACTS,
  MOCK_LOCAL_IMPACT_SITES,
  MOCK_STATION_LINKS,
  MOCK_STATIONS,
} from "../mock/stations";
import { categoryForStage } from "../water-level";
import { WINDOW_HOURS, type DataRepository } from "./types";

function summarize(s: Station, now: number): StationSummary {
  const latest = s.supported_parameters.map((p) => {
    const obs = generateObservations(s.station_id, p, 26, now);
    return { parameter_code: p, observation: obs.at(-1) ?? null };
  });
  const times = latest.map((l) => l.observation?.observed_at).filter(Boolean) as string[];
  const stage =
    latest.find((reading) => reading.parameter_code === "00065")?.observation?.value ?? null;
  const stageObservations = s.supported_parameters.includes("00065")
    ? generateObservations(s.station_id, "00065", 26, now)
    : [];
  const previousHour = stageObservations.at(-5)?.value ?? null;
  const previousSixHours = stageObservations.at(-25)?.value ?? null;
  const change1h =
    stage != null && previousHour != null ? Math.round((stage - previousHour) * 100) / 100 : null;
  const change6h =
    stage != null && previousSixHours != null
      ? Math.round((stage - previousSixHours) * 100) / 100
      : null;
  const link = MOCK_STATION_LINKS.find(
    (item) => item.usgs_station_id === s.station_id && item.verified,
  );
  const floodThresholds = link
    ? {
        unit: "ft" as const,
        action: link.action_stage,
        minor: link.minor_stage,
        moderate: link.moderate_stage,
        major: link.major_stage,
      }
    : null;
  const alerts = generateAlerts(now).filter((alert) => alert.counties.includes(s.county));
  const officialAlertStatus = alerts.some((alert) => alert.event.includes("Warning"))
    ? "warning"
    : alerts.some((alert) => alert.event.includes("Watch"))
      ? "watch"
      : "none";
  const freshness = freshnessOf(times.sort().at(-1) ?? null, now);
  const trend =
    change1h == null
      ? "unknown"
      : change1h >= 0.25
        ? "rising"
        : change1h <= -0.25
          ? "falling"
          : "steady";
  const status =
    freshness === "unavailable"
      ? "unavailable"
      : freshness === "stale"
        ? "stale"
        : officialAlertStatus === "warning"
          ? "official_warning"
          : officialAlertStatus === "watch"
            ? "official_watch"
            : trend === "rising"
              ? "rising"
              : "normal";
  return {
    ...s,
    latest,
    last_observed_at: times.sort().at(-1) ?? null,
    fetched_at: new Date(now).toISOString(),
    has_verified_forecast: Boolean(link),
    status,
    trend,
    latest_stage: stage,
    change_1h: change1h,
    change_6h: change6h,
    min_24h: stageObservations.length
      ? Math.min(...stageObservations.map((observation) => observation.value))
      : null,
    max_24h: stageObservations.length
      ? Math.max(...stageObservations.map((observation) => observation.value))
      : null,
    minor_flood_stage: floodThresholds?.minor ?? null,
    water_level_category: categoryForStage(stage, floodThresholds),
    official_alert_status: officialAlertStatus,
    flood_thresholds: floodThresholds,
    flood_impacts: link ? (MOCK_FLOOD_IMPACTS[link.noaa_gauge_id] ?? []) : [],
    local_impact_sites: MOCK_LOCAL_IMPACT_SITES.filter((site) => site.station_id === s.station_id),
  };
}

export const mockRepository: DataRepository = {
  mode: "mock",
  async listStations(query) {
    const now = Date.now();
    const q = query?.trim().toLowerCase();
    return MOCK_STATIONS.filter(
      (s) =>
        !q ||
        [s.name, s.river, s.county, s.source_station_id].some((f) => f.toLowerCase().includes(q)),
    ).map((s) => summarize(s, now));
  },
  async getStation(id) {
    const s = MOCK_STATIONS.find((x) => x.station_id === id);
    return s ? summarize(s, Date.now()) : null;
  },
  async getObservations(id, parameter, window) {
    const s = MOCK_STATIONS.find((x) => x.station_id === id);
    if (!s || !s.supported_parameters.includes(parameter)) return [];
    return generateObservations(id, parameter, WINDOW_HOURS[window]);
  },
  async getForecast(id, parameter: ParameterCode) {
    const link = MOCK_STATION_LINKS.find((l) => l.usgs_station_id === id);
    if (!link) return { status: "unavailable", reason: "No NOAA gauge is mapped to this station." };
    if (!link.verified)
      return {
        status: "unavailable",
        reason: `NOAA gauge ${link.noaa_gauge_id} match not yet verified.`,
      };
    return { status: "available", forecast: generateForecast(id, link.noaa_gauge_id, parameter) };
  },
  async listAlerts() {
    return generateAlerts();
  },
  async getHealth() {
    const now = Date.now();
    const runs = generateRuns(now);
    const providers: ProviderHealth[] = (Object.keys(POLL_MIN) as Provider[]).map((source) => {
      const mine = runs.filter((r) => r.source === source);
      const ok = mine.filter((r) => r.status !== "failed");
      const last = ok[0]?.finished_at ?? null;
      const lagMin = last ? (now - new Date(last).getTime()) / 60000 : Infinity;
      return {
        source,
        poll_interval_min: POLL_MIN[source],
        last_success_at: last,
        success_rate_24h: mine.length ? ok.length / mine.length : 0,
        avg_duration_s:
          mine.reduce(
            (a, r) =>
              a + (new Date(r.finished_at).getTime() - new Date(r.started_at).getTime()) / 1000,
            0,
          ) / Math.max(1, mine.length),
        records_24h: mine.reduce((a, r) => a + r.inserted_count, 0),
        stale: lagMin > POLL_MIN[source] * 3,
      };
    });
    void freshnessOf;
    return { generated_at: new Date(now).toISOString(), data_mode: "mock", providers, runs };
  },
};
