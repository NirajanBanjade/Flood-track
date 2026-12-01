import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { alertsQuery, forecastQuery, observationsQuery, stationQuery } from "@/lib/queries";
import { PARAMETERS, type ParameterCode, type StationSummary } from "@/lib/domain/types";
import type { ObservationWindow } from "@/lib/repository/types";
import { FreshnessBadge } from "@/components/FreshnessBadge";
import { StationChart } from "@/components/StationChart";
import { WaterLevelGuide } from "@/components/WaterLevelGuide";
import { SavePlacePanel } from "@/components/SavePlacePanel";
import { AlertCard } from "@/components/AlertCard";
import { formatUtc, freshnessOf } from "@/lib/freshness";
import { thresholdsForStation } from "@/lib/water-level";

export const Route = createFileRoute("/stations/$id")({
  loader: async ({ context, params }) => {
    const station = await context.queryClient.ensureQueryData(stationQuery(params.id));
    if (!station) throw notFound();
    const parameter = station.supported_parameters[0] ?? "00065";
    await Promise.all([
      context.queryClient.ensureQueryData(observationsQuery(params.id, parameter, "24h")),
      context.queryClient.ensureQueryData(forecastQuery(params.id, parameter)),
      context.queryClient.ensureQueryData(alertsQuery()),
    ]);
    return { name: station.name, site: station.source_station_id };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return {
        meta: [{ title: "Gauge not found — FloodTrack" }, { name: "robots", content: "noindex" }],
      };
    const title = `${loaderData.name} (USGS ${loaderData.site}) — FloodTrack`;
    const desc = `Latest stage/flow, 24h & 7d trend, NOAA forecast and NWS alerts for ${loaderData.name}.`;
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
      ],
    };
  },
  component: StationPage,
});

function StationPage() {
  const { id } = Route.useParams();
  const { data: station } = useSuspenseQuery(stationQuery(id));
  const [parameter, setParameter] = useState<ParameterCode>(
    station?.supported_parameters[0] ?? "00065",
  );
  const [window, setWindow] = useState<ObservationWindow>("24h");
  const obsQ = useQuery(observationsQuery(id, parameter, window));
  const fcQ = useQuery(forecastQuery(id, parameter));
  const alertsQ = useQuery(alertsQuery());
  if (!station) return null;

  const meta = PARAMETERS[parameter];
  const latest = station.latest.find((l) => l.parameter_code === parameter)?.observation ?? null;
  const fresh = freshnessOf(latest?.observed_at);
  const obs = obsQ.data ?? [];
  const forecast = fcQ.data?.status === "available" ? fcQ.data.forecast : null;
  const relatedAlerts = (alertsQ.data ?? []).filter((a) => a.counties.includes(station.county));
  const resolvedThresholds = thresholdsForStation(station);

  // Trend (F06): same parameter & unit only.
  const first = obs[0];
  const last = obs.at(-1);
  const change = first && last && first.unit === last.unit ? last.value - first.value : null;
  const change1h = changeSince(obs, 1);
  const change6h = changeSince(obs, 6);
  const selectedTrend: StationSummary["trend"] =
    change1h == null
      ? "unknown"
      : Math.abs(change1h) < (parameter === "00065" ? 0.05 : 1)
        ? "steady"
        : change1h > 0
          ? "rising"
          : "falling";
  const range = obs.length
    ? {
        min: Math.min(...obs.map((item) => item.value)),
        max: Math.max(...obs.map((item) => item.value)),
      }
    : null;

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">
          Gauges
        </Link>{" "}
        / <span>{station.river}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{station.name}</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            USGS {station.source_station_id} · {station.county} Co., TX · {station.lat.toFixed(4)},{" "}
            {station.lon.toFixed(4)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SavePlacePanel station={station} />
          <a
            href={station.source_url}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-accent"
          >
            USGS station page ↗
          </a>
        </div>
      </header>

      <div role="tablist" aria-label="Parameter" className="flex gap-1">
        {station.supported_parameters.map((p) => (
          <button
            key={p}
            role="tab"
            aria-selected={p === parameter}
            onClick={() => setParameter(p)}
            className={`rounded-md px-3 py-1.5 text-sm ${p === parameter ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}
          >
            {PARAMETERS[p].label} <span className="font-mono text-xs opacity-75">({p})</span>
          </button>
        ))}
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-card p-5 md:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="text-sm text-muted-foreground">Latest {meta.label.toLowerCase()}</h2>
            <FreshnessBadge observedAt={latest?.observed_at} showAge={false} />
          </div>
          {latest && fresh !== "unavailable" ? (
            <p className="mt-2 font-mono text-4xl font-semibold">
              {latest.value.toLocaleString()}{" "}
              <span className="text-lg text-muted-foreground">{latest.unit}</span>
            </p>
          ) : (
            <p className="mt-2 text-lg text-unavailable">No recent reading available</p>
          )}
          <dl className="mt-4 space-y-1 font-mono text-xs text-muted-foreground">
            <Row k="Reading status" v={(station.status ?? "unavailable").replaceAll("_", " ")} />
            <Row k="Direction" v={plainTrend(selectedTrend, change1h, meta.unit)} />
            <Row k="Last hour" v={plainChange(change1h, meta.unit)} />
            <Row k="Last 6 hours" v={plainChange(change6h, meta.unit)} />
            <Row
              k={`${window} range`}
              v={
                range
                  ? `${range.min.toLocaleString()}–${range.max.toLocaleString()} ${meta.unit}`
                  : "—"
              }
            />
            <Row k="Observed (agency)" v={formatUtc(latest?.observed_at)} />
            <Row
              k="Fetched by FloodTrack"
              v={formatUtc(latest?.ingested_at ?? station.fetched_at)}
            />
            <Row
              k="Quality"
              v={latest ? (latest.quality_code === "P" ? "Provisional" : "Approved") : "—"}
            />
            <Row k="Source" v="USGS Water Data" />
          </dl>
          <p className="mt-4 rounded-md bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
            {parameter === "00065"
              ? "Gauge height is the water surface above this gauge's local reference point. It is not the depth of water on nearby roads."
              : "Streamflow is the volume of water passing this gauge each second. It helps show how much water is moving downstream."}
          </p>
          {fresh === "stale" && (
            <p className="mt-3 text-xs text-stale">
              ◐ This reading is older than 60 minutes and may not reflect current conditions.
            </p>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card p-5 md:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">
              Observed trend{forecast ? " + official forecast" : ""}
            </h2>
            <div
              role="group"
              aria-label="Chart time range"
              className="flex rounded-md border border-border p-0.5 text-xs"
            >
              {(["24h", "7d"] as ObservationWindow[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setWindow(option)}
                  aria-pressed={window === option}
                  className={`rounded px-2.5 py-1 ${window === option ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {option === "24h" ? "24 hours" : "7 days"}
                </button>
              ))}
            </div>
          </div>
          {obsQ.isLoading ? (
            <div className="h-72 animate-pulse rounded bg-muted" />
          ) : obs.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-unavailable">
              No observations in this window.
            </div>
          ) : (
            <StationChart
              observations={obs}
              forecast={forecast}
              unit={meta.unit}
              thresholds={parameter === "00065" ? resolvedThresholds : null}
            />
          )}
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
            {change !== null && (
              <span>
                Change over {window}:{" "}
                <strong className="font-mono text-foreground">
                  {change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}
                  {change.toLocaleString(undefined, { maximumFractionDigits: 2 })} {meta.unit}
                </strong>
              </span>
            )}
            {fcQ.data?.status === "available" && (
              <span>
                NOAA {fcQ.data.forecast.gauge_id} forecast issued{" "}
                {formatUtc(fcQ.data.forecast.issued_at)} ·{" "}
                <a
                  className="underline"
                  href={fcQ.data.forecast.source_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  source ↗
                </a>
              </span>
            )}
            {fcQ.data?.status === "unavailable" && (
              <span>Forecast not available: {fcQ.data.reason}</span>
            )}
          </div>
          <details className="mt-3 text-xs">
            <summary className="cursor-pointer text-muted-foreground">
              Data table (accessible view, last 12 readings)
            </summary>
            <table className="mt-2 w-full font-mono">
              <caption className="sr-only">Recent {meta.label} observations</caption>
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1">Observed (UTC)</th>
                  <th>Value</th>
                  <th>Quality</th>
                </tr>
              </thead>
              <tbody>
                {obs
                  .slice(-12)
                  .reverse()
                  .map((o) => (
                    <tr key={o.observed_at} className="border-t border-border">
                      <td className="py-1">{formatUtc(o.observed_at)}</td>
                      <td>
                        {o.value} {o.unit}
                      </td>
                      <td>{o.quality_code}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </div>
      </section>

      {parameter === "00065" && (
        <WaterLevelGuide
          stage={latest?.value ?? null}
          thresholds={resolvedThresholds}
          impacts={station.flood_impacts}
          localImpactSites={station.local_impact_sites}
          forecast={forecast}
        />
      )}

      <section aria-labelledby="sa" className="space-y-2">
        <h2 id="sa" className="font-semibold">
          Official alerts covering {station.county} County
        </h2>
        <p className="text-xs text-muted-foreground">
          Alert coverage is geographic (by county/zone), not determined by nearest gauge.
        </p>
        {relatedAlerts.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            No active flood-related NWS alerts for this county.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {relatedAlerts.map((a) => (
              <AlertCard key={a.official_alert_id} alert={a} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt>{k}</dt>
      <dd className="text-foreground">{v}</dd>
    </div>
  );
}

function plainChange(change: number | null | undefined, unit: string) {
  if (change == null) return "Not enough data";
  if (Math.abs(change) < 0.01) return "Almost unchanged";
  return `${change > 0 ? "Up" : "Down"} ${Math.abs(change).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}`;
}

function plainTrend(
  trend: StationSummary["trend"],
  change: number | null | undefined,
  unit: string,
) {
  if (!trend || trend === "unknown") return "Not enough data";
  if (trend === "steady") return "Holding steady";
  return `${trend === "rising" ? "Rising" : "Falling"}${change == null ? "" : ` (${Math.abs(change).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit} in 1 hr)`}`;
}

function changeSince(
  observations: Array<{ observed_at: string; value: number; unit: string }>,
  hours: number,
) {
  const latest = observations.at(-1);
  if (!latest) return null;
  const target = new Date(latest.observed_at).getTime() - hours * 60 * 60 * 1000;
  const candidates = observations.filter((item) => new Date(item.observed_at).getTime() <= target);
  const prior = candidates.at(-1);
  return prior && prior.unit === latest.unit ? latest.value - prior.value : null;
}
