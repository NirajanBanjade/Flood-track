import type {
  Alert,
  ForecastResult,
  HealthReport,
  Observation,
  ParameterCode,
  StationSummary,
} from "../domain/types";
import type { DataRepository, ObservationWindow } from "./types";

type Envelope<T> = { version: "v1"; data: T };

function baseUrl(): string {
  const value = process.env["FLOODTRACK_API_BASE_URL"]?.replace(/\/$/, "");
  if (!value) throw new Error("FLOODTRACK_API_BASE_URL is not configured");
  return value;
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${baseUrl()}${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`FloodTrack API ${response.status}: ${path}`);
  return ((await response.json()) as Envelope<T>).data;
}

export const sqlRepository: DataRepository = {
  mode: "sql",
  listStations: (query) =>
    request<StationSummary[]>(`/api/stations${query ? `?query=${encodeURIComponent(query)}` : ""}`),
  getStation: (id) => request<StationSummary | null>(`/api/stations/${encodeURIComponent(id)}`),
  async getObservations(
    id: string,
    parameter: ParameterCode,
    window: ObservationWindow,
  ): Promise<Observation[]> {
    const data = await request<{ observations: Observation[] }>(
      `/api/stations/${encodeURIComponent(id)}/observations?parameter=${parameter}&window=${window}`,
    );
    return data.observations;
  },
  getForecast: (id, parameter) =>
    request<ForecastResult>(
      `/api/stations/${encodeURIComponent(id)}/forecast?parameter=${parameter}`,
    ),
  listAlerts: () => request<Alert[]>("/api/alerts"),
  getHealth: () => request<HealthReport>("/api/health"),
};
