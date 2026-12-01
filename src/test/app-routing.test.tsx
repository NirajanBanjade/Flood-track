import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { routeTree } from "@/routeTree.gen";

vi.mock("@/lib/api.functions", async () => {
  const { mockRepository } = await import("@/lib/repository/mockRepository");
  return {
    listStationsFn: ({ data }: { data?: { query?: string } }) =>
      mockRepository.listStations(data?.query),
    getStationFn: ({ data }: { data: { id: string } }) => mockRepository.getStation(data.id),
    getObservationsFn: ({
      data,
    }: {
      data: { id: string; parameter: "00065" | "00060"; window: "24h" | "7d" };
    }) => mockRepository.getObservations(data.id, data.parameter, data.window),
    getForecastFn: ({ data }: { data: { id: string; parameter: "00065" | "00060" } }) =>
      mockRepository.getForecast(data.id, data.parameter),
    listAlertsFn: () => mockRepository.listAlerts(),
    getHealthFn: () => mockRepository.getHealth(),
  };
});

function routerAt(path: string) {
  const queryClient = new QueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  return router;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("App routing", () => {
  it("renders the index route", async () => {
    const router = routerAt("/");
    await router.load();
    expect(router.state.location.pathname).toBe("/");
    expect(router.state.matches.at(-1)?.routeId).toBe("/");
  });

  it("renders the not-found route", async () => {
    const router = routerAt("/this-route-does-not-exist");
    await router.load();
    expect(router.state.location.pathname).toBe("/this-route-does-not-exist");
    expect(router.state.matches.at(-1)?.routeId).toBe("__root__");
  });
});
