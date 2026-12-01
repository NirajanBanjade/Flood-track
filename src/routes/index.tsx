import { ClientOnly, Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";
import { alertsQuery, stationsQuery } from "@/lib/queries";
import { PARAMETERS, type StationSummary } from "@/lib/domain/types";
import { FreshnessBadge } from "@/components/FreshnessBadge";
import { AlertCard } from "@/components/AlertCard";
import { freshnessOf } from "@/lib/freshness";
import { CATEGORY_LABELS, categoryForStage, thresholdsForStation } from "@/lib/water-level";

const StationMap = lazy(() => import("@/components/StationMap"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FloodTrack — Central Texas river gauges" },
      {
        name: "description",
        content:
          "Search ~20 monitored Central Texas river gauges with latest stage, flow, freshness and official flood alerts.",
      },
      { property: "og:title", content: "FloodTrack — Central Texas river gauges" },
      {
        property: "og:description",
        content: "Latest river readings, trends and NWS flood alerts in one place.",
      },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(stationsQuery()),
      context.queryClient.ensureQueryData(alertsQuery()),
    ]);
  },
  component: Index,
});

type Filter = "all" | "live" | "stale" | "unavailable" | "forecast";

function Index() {
  const { data: stations } = useSuspenseQuery(stationsQuery());
  const { data: alerts } = useSuspenseQuery(alertsQuery());
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return stations.filter((st) => {
      if (
        s &&
        ![st.name, st.river, st.county, st.source_station_id].some((f) =>
          f.toLowerCase().includes(s),
        )
      )
        return false;
      if (filter === "forecast") return st.has_verified_forecast;
      if (filter !== "all") return freshnessOf(st.last_observed_at) === filter;
      return true;
    });
  }, [stations, q, filter]);

  const counts = { live: 0, stale: 0, unavailable: 0 };
  stations.forEach((s) => counts[freshnessOf(s.last_observed_at)]++);

  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Central Texas pilot region</h1>
          <p className="mt-1 text-muted-foreground">
            {stations.length} curated USGS gauges · Guadalupe, Blanco, San Marcos, Colorado & San
            Antonio basins
          </p>
        </div>
        <dl className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
          <Stat label="Live" value={counts.live} cls="text-live" />
          <Stat label="Stale" value={counts.stale} cls="text-stale" />
          <Stat label="No data" value={counts.unavailable} cls="text-unavailable" />
          <Stat label="Alerts" value={alerts.length} cls="text-sev-severe" />
        </dl>
      </section>

      <section aria-label="How to understand the readings" className="grid gap-3 sm:grid-cols-3">
        <ReadingHelp
          title="Gauge height"
          value="Water level at the gauge"
          detail="Feet above that gauge's own reference point—not the depth on a road."
        />
        <ReadingHelp
          title="Streamflow"
          value="How much water is moving"
          detail="Cubic feet passing the gauge each second. Larger numbers mean more moving water."
        />
        <ReadingHelp
          title="Flood stage"
          value="A location-specific threshold"
          detail="Action, minor, moderate, and major levels differ at every gauge."
        />
      </section>

      {alerts.length > 0 && (
        <section aria-labelledby="alerts-h" className="space-y-2">
          <div className="flex items-center justify-between">
            <h2
              id="alerts-h"
              className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Active official NWS alerts
            </h2>
            <Link to="/alerts" className="text-xs text-primary underline">
              View all
            </Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {alerts.map((a) => (
              <AlertCard key={a.official_alert_id} alert={a} compact />
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <label htmlFor="search" className="sr-only">
            Search gauges
          </label>
          <input
            id="search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by gauge, river, county or USGS site #"
            className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground"
          />
          <div role="group" aria-label="Filter" className="flex flex-wrap gap-1">
            {(["all", "live", "stale", "unavailable", "forecast"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`rounded-full border px-3 py-1 text-xs capitalize ${filter === f ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
              >
                {f === "forecast" ? "Has NOAA forecast" : f}
              </button>
            ))}
          </div>
          <ul
            className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card"
            aria-label="Monitored gauges"
          >
            {filtered.length === 0 && (
              <li className="p-6 text-center text-sm text-muted-foreground">
                No monitored gauges match.
              </li>
            )}
            {filtered.map((s) => (
              <li key={s.station_id}>
                <Link
                  to="/stations/$id"
                  params={{ id: s.station_id }}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      USGS {s.source_station_id} · {s.county} Co.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="flex flex-wrap justify-end gap-x-3 gap-y-1 font-mono text-sm">
                      {s.latest.map((l) => (
                        <span key={l.parameter_code} title={PARAMETERS[l.parameter_code].label}>
                          {l.observation &&
                          freshnessOf(l.observation.observed_at) !== "unavailable" ? (
                            <>
                              <span className="text-xs text-muted-foreground">
                                {PARAMETERS[l.parameter_code].short}
                              </span>{" "}
                              {l.observation.value.toLocaleString()}{" "}
                              <span className="text-xs text-muted-foreground">
                                {l.observation.unit}
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </span>
                      ))}
                    </div>
                    {stationCategory(s) !== "unknown" && (
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {CATEGORY_LABELS[stationCategory(s)]}
                      </span>
                    )}
                    <FreshnessBadge observedAt={s.last_observed_at} />
                    {s.status && (
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {s.status.replaceAll("_", " ")}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="h-[420px] overflow-hidden rounded-lg border border-border lg:sticky lg:top-20 lg:h-[600px]">
          <ClientOnly fallback={<div className="h-full animate-pulse bg-muted" />}>
            <Suspense fallback={<div className="h-full animate-pulse bg-muted" />}>
              <StationMap stations={filtered} />
            </Suspense>
          </ClientOnly>
        </div>
      </section>
    </div>
  );
}

function ReadingHelp({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <details className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">
        {title}: <span className="font-normal text-muted-foreground">{value}</span>
      </summary>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{detail}</p>
    </details>
  );
}

function stationCategory(station: StationSummary) {
  const stage = station.latest.find((item) => item.parameter_code === "00065")?.observation?.value;
  return station.water_level_category ?? categoryForStage(stage, thresholdsForStation(station));
}

function Stat({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2">
      <dd className={`text-xl font-semibold ${cls}`}>{value}</dd>
      <dt className="text-muted-foreground">{label}</dt>
    </div>
  );
}
