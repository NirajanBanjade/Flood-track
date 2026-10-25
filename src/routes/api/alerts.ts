import { createFileRoute } from "@tanstack/react-router";
import { ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

export const Route = createFileRoute("/api/alerts")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const area = new URL(request.url).searchParams.get("area") ?? "TX";
        return ok(await getRepository().listAlerts(area.slice(0, 2)));
      },
    },
  },
});
