import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { healthQuery } from "@/lib/queries";
import { formatAge, formatUtc } from "@/lib/freshness";

// PLACEHOLDER: auth — this page is meant to be private. Add an auth gate
// (e.g. move under an _authenticated layout) before going public.
export const Route = createFileRoute("/admin/health")({
  head: () => ({
    meta: [
      { title: "Pipeline health — FloodTrack" },
      {
        name: "description",
        content: "Ingestion pipeline monitoring for USGS, NOAA and NWS feeds.",
      },
      { property: "og:title", content: "Pipeline health — FloodTrack" },
      {
        property: "og:description",
        content: "Provider success rates, latency and recent ingestion runs.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(healthQuery()),
  component: Health,
});

const STATUS = { success: "text-live", partial: "text-stale", failed: "text-destructive" } as const;

function Health() {
  const { data } = useSuspenseQuery(healthQuery());
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pipeline health</h1>
          <p className="text-sm text-muted-foreground">
            Ingestion → raw store → normalize → serving store → API
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded border border-stale/40 bg-stale/10 px-2 py-1 text-stale">
            Private · auth placeholder
          </span>
          <span className="rounded border border-border px-2 py-1 font-mono">
            mode: {data.data_mode}
          </span>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {data.providers.map((p) => (
          <div
            key={p.source}
            className={`rounded-lg border bg-card p-5 ${p.stale ? "border-stale" : "border-border"}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{p.source}</h2>
              {p.stale ? (
                <span className="text-xs text-stale">◐ Delayed feed</span>
              ) : (
                <span className="text-xs text-live">● Healthy</span>
              )}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-y-2 font-mono text-xs">
              <dt className="text-muted-foreground">Poll interval</dt>
              <dd>{p.poll_interval_min} min</dd>
              <dt className="text-muted-foreground">Last success</dt>
              <dd>{formatAge(p.last_success_at)}</dd>
              <dt className="text-muted-foreground">Success rate</dt>
              <dd>{Math.round(p.success_rate_24h * 100)}%</dd>
              <dt className="text-muted-foreground">Avg duration</dt>
              <dd>{p.avg_duration_s.toFixed(1)} s</dd>
              <dt className="text-muted-foreground">Rows inserted</dt>
              <dd>{p.records_24h.toLocaleString()}</dd>
            </dl>
          </div>
        ))}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground">
        <h2 className="mb-2 text-sm font-semibold text-foreground">Where services plug in</h2>
        <ul className="grid gap-1 md:grid-cols-2 font-mono">
          <li>Raw store → Azure Blob (AZURE_STORAGE_CONNECTION_STRING)</li>
          <li>Serving store → Azure SQL (AZURE_SQL_CONNECTION_STRING)</li>
          <li>Telemetry → App Insights (APPLICATIONINSIGHTS_CONNECTION_STRING)</li>
          <li>Pollers → azure-functions/function_app.py timers</li>
        </ul>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Recent ingestion runs</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full font-mono text-xs">
            <thead className="bg-secondary text-left text-muted-foreground">
              <tr>
                {[
                  "Run",
                  "Source",
                  "Started (UTC)",
                  "Duration",
                  "Fetched",
                  "Inserted",
                  "Status",
                  "Error",
                ].map((h) => (
                  <th key={h} className="p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.runs.map((r) => (
                <tr key={r.run_id} className="border-t border-border">
                  <td className="p-2">{r.run_id}</td>
                  <td className="p-2">{r.source}</td>
                  <td className="p-2">{formatUtc(r.started_at)}</td>
                  <td className="p-2">
                    {(
                      (new Date(r.finished_at).getTime() - new Date(r.started_at).getTime()) /
                      1000
                    ).toFixed(1)}{" "}
                    s
                  </td>
                  <td className="p-2">{r.fetched_count}</td>
                  <td className="p-2">{r.inserted_count}</td>
                  <td className={`p-2 ${STATUS[r.status]}`}>{r.status}</td>
                  <td className="p-2 text-muted-foreground">{r.error_category ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
