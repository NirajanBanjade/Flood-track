import { createFileRoute } from "@tanstack/react-router";
import { apiError, ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

export const Route = createFileRoute("/api/stations/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const s = await getRepository().getStation(params.id);
        return s ? ok(s) : apiError(404, "station_not_found", `No monitored station ${params.id}`);
      },
    },
  },
});
