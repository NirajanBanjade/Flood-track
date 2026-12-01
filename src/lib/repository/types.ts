import type {
  Alert,
  ForecastResult,
  HealthReport,
  Observation,
  ParameterCode,
  StationSummary,
} from "../domain/types";

export type ObservationWindow = "24h" | "7d";
export const WINDOW_HOURS: Record<ObservationWindow, number> = { "24h": 24, "7d": 168 };

/**
 * Serving-layer contract. The UI and API only talk to this interface.
 * - mockRepository: active today (demo data)
 * - sqlRepository:  PLACEHOLDER for Azure SQL (see sqlRepository.ts)
 */
export interface DataRepository {
  mode: "mock" | "sql";
  listStations(query?: string): Promise<StationSummary[]>;
  getStation(id: string): Promise<StationSummary | null>;
  getObservations(
    id: string,
    parameter: ParameterCode,
    window: ObservationWindow,
  ): Promise<Observation[]>;
  getForecast(id: string, parameter: ParameterCode): Promise<ForecastResult>;
  listAlerts(area?: string): Promise<Alert[]>;
  getHealth(): Promise<HealthReport>;
}
