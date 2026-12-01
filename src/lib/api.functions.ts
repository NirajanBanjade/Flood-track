import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRepository } from "./repository";

const param = z.enum(["00065", "00060"]);
const win = z.enum(["24h", "7d"]);

export const listStationsFn = createServerFn({ method: "GET" })
  .validator((d: { query?: string } | undefined) =>
    z.object({ query: z.string().max(100).optional() }).parse(d ?? {}),
  )
  .handler(async ({ data }) => getRepository().listStations(data.query));

export const getStationFn = createServerFn({ method: "GET" })
  .validator((d: { id: string }) => z.object({ id: z.string().max(40) }).parse(d))
  .handler(async ({ data }) => getRepository().getStation(data.id));

export const getObservationsFn = createServerFn({ method: "GET" })
  .validator((d: { id: string; parameter: string; window: string }) =>
    z.object({ id: z.string().max(40), parameter: param, window: win }).parse(d),
  )
  .handler(async ({ data }) =>
    getRepository().getObservations(data.id, data.parameter, data.window),
  );

export const getForecastFn = createServerFn({ method: "GET" })
  .validator((d: { id: string; parameter: string }) =>
    z.object({ id: z.string().max(40), parameter: param }).parse(d),
  )
  .handler(async ({ data }) => getRepository().getForecast(data.id, data.parameter));

export const listAlertsFn = createServerFn({ method: "GET" }).handler(async () =>
  getRepository().listAlerts("TX"),
);

export const getHealthFn = createServerFn({ method: "GET" }).handler(async () =>
  getRepository().getHealth(),
);
