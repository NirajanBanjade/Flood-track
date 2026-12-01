import { createFileRoute } from "@tanstack/react-router";
import { apiError, ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

export const Route = createFileRoute("/api/stations/$id/observations")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const sp = new URL(request.url).searchParams;
        const parameter = sp.get("parameter") ?? "00065";
        const window = sp.get("window") ?? "24h";
        if (parameter !== "00065" && parameter !== "00060")
          return apiError(400, "bad_parameter", "parameter must be 00065 or 00060");
        if (window !== "24h" && window !== "7d")
          return apiError(400, "bad_window", "window must be 24h or 7d (max range)");
        const obs = await getRepository().getObservations(params.id, parameter, window);
        return ok({
          station_id: params.id,
          parameter,
          window,
          count: obs.length,
          observations: obs,
        });
      },
    },
  },
});
