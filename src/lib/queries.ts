import { queryOptions } from "@tanstack/react-query";
import {
  getForecastFn,
  getHealthFn,
  getObservationsFn,
  getStationFn,
  listAlertsFn,
  listStationsFn,
} from "./api.functions";
import type { ParameterCode } from "./domain/types";
import type { ObservationWindow } from "./repository/types";

const REFRESH = 5 * 60 * 1000;

export const stationsQuery = () =>
  queryOptions({
    queryKey: ["stations"],
    queryFn: () => listStationsFn({ data: {} }),
    refetchInterval: REFRESH,
  });
export const stationQuery = (id: string) =>
  queryOptions({
    queryKey: ["station", id],
    queryFn: () => getStationFn({ data: { id } }),
    refetchInterval: REFRESH,
  });
export const observationsQuery = (
  id: string,
  parameter: ParameterCode,
  window: ObservationWindow,
) =>
  queryOptions({
    queryKey: ["observations", id, parameter, window],
    queryFn: () => getObservationsFn({ data: { id, parameter, window } }),
    refetchInterval: REFRESH,
  });
export const forecastQuery = (id: string, parameter: ParameterCode) =>
  queryOptions({
    queryKey: ["forecast", id, parameter],
    queryFn: () => getForecastFn({ data: { id, parameter } }),
  });
export const alertsQuery = () =>
  queryOptions({ queryKey: ["alerts"], queryFn: () => listAlertsFn(), refetchInterval: REFRESH });
export const healthQuery = () =>
  queryOptions({ queryKey: ["health"], queryFn: () => getHealthFn(), refetchInterval: 60_000 });
