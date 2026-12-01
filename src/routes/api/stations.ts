import { createFileRoute } from "@tanstack/react-router";
import { apiError, ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

export const Route = createFileRoute("/api/stations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const query = new URL(request.url).searchParams.get("query") ?? undefined;
        if (query && query.length > 100)
          return apiError(400, "query_too_long", "query must be ≤ 100 chars");
        const stations = await getRepository().listStations(query);
        return ok(stations.map(({ latest: _l, ...s }) => s));
      },
    },
  },
});
