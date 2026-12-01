import { createFileRoute } from "@tanstack/react-router";
import { apiError, ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

export const Route = createFileRoute("/api/stations/$id/forecast")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const parameter = new URL(request.url).searchParams.get("parameter") ?? "00065";
        if (parameter !== "00065" && parameter !== "00060")
          return apiError(400, "bad_parameter", "parameter must be 00065 or 00060");
        return ok(await getRepository().getForecast(params.id, parameter), 300);
      },
    },
  },
});
