// Domain types. These mirror the SQL tables in azure-functions/sql/schema.sql.
// Keep the two in sync when the schema changes.

export type ParameterCode = "00065" | "00060"; // gauge height (ft), discharge (ft³/s)

export const PARAMETERS: Record<ParameterCode, { label: string; unit: string; short: string }> = {
  "00065": { label: "Gauge height", unit: "ft", short: "Stage" },
  "00060": { label: "Streamflow", unit: "ft³/s", short: "Flow" },
};

export type Provider = "USGS" | "NOAA" | "NWS";

export interface Station {
  station_id: string; // internal id, e.g. "usgs-08167500"
  source: "USGS";
  source_station_id: string; // USGS site number
  name: string;
  river: string;
  county: string;
  lat: number;
  lon: number;
  supported_parameters: ParameterCode[];
  active: boolean;
  source_url: string;
}

export interface Observation {
  station_id: string;
  parameter_code: ParameterCode;
  observed_at: string; // ISO 8601 UTC — agency timestamp
  value: number;
  unit: string;
  quality_code: "P" | "A"; // Provisional / Approved
  source: Provider;
  ingested_at: string; // ISO 8601 UTC — when FloodTrack fetched it
}

export interface ForecastPoint {
  valid_at: string;
  value: number;
}

export interface Forecast {
  gauge_id: string; // NOAA LID
  parameter_code: ParameterCode;
  issued_at: string;
  unit: string;
  points: ForecastPoint[];
  source_url: string;
}

export type ForecastResult =
  | { status: "available"; forecast: Forecast }
  | { status: "unavailable"; reason: string };

export type AlertSeverity = "Extreme" | "Severe" | "Moderate" | "Minor" | "Unknown";

export interface Alert {
  official_alert_id: string;
  event: string; // e.g. "Flood Warning"
  severity: AlertSeverity;
  headline: string;
  description: string;
  area_desc: string;
  counties: string[];
  sent: string;
  onset: string;
  expires: string;
  source_url: string;
}

export interface StationLink {
  usgs_station_id: string;
  noaa_gauge_id: string;
  verified: boolean;
  method: string;
}

export type RunStatus = "success" | "partial" | "failed";

export interface IngestionRun {
  run_id: string;
  source: Provider;
  started_at: string;
  finished_at: string;
  fetched_count: number;
  inserted_count: number;
  status: RunStatus;
  error_category: string | null;
}

export interface LatestReading {
  parameter_code: ParameterCode;
  observation: Observation | null;
}

export interface StationSummary extends Station {
  latest: LatestReading[];
  last_observed_at: string | null;
  fetched_at: string;
  has_verified_forecast: boolean;
  status?: "normal" | "rising" | "official_watch" | "official_warning" | "stale" | "unavailable";
  trend?: "rising" | "falling" | "steady" | "unknown";
  latest_stage?: number | null;
  change_1h?: number | null;
  change_6h?: number | null;
  min_24h?: number | null;
  max_24h?: number | null;
  minor_flood_stage?: number | null;
}

export interface ProviderHealth {
  source: Provider;
  poll_interval_min: number;
  last_success_at: string | null;
  success_rate_24h: number;
  avg_duration_s: number;
  records_24h: number;
  stale: boolean;
}

export interface HealthReport {
  generated_at: string;
  data_mode: "mock" | "sql";
  providers: ProviderHealth[];
  runs: IngestionRun[];
}
