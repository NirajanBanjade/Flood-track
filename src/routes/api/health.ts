import { createFileRoute } from "@tanstack/react-router";
import { ok } from "@/lib/api-response";
import { getRepository } from "@/lib/repository";

// Basic public status only — no secrets or detailed operational data.
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        const repo = getRepository();
        return ok({ status: "ok", data_mode: repo.mode }, 30);
      },
    },
  },
});
