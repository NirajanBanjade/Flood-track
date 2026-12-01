import type {
  FloodImpact,
  FloodThresholds,
  Forecast,
  LocalImpactSite,
  WaterLevelCategory,
} from "@/lib/domain/types";
import {
  CATEGORY_EXPLANATIONS,
  CATEGORY_LABELS,
  categoryForStage,
  firstForecastCrossing,
  forecastCrest,
  nextThreshold,
  relevantImpact,
} from "@/lib/water-level";

const CATEGORY_STYLE: Record<WaterLevelCategory, string> = {
  unknown: "border-unavailable/40 bg-unavailable/10 text-unavailable",
  below_action: "border-live/40 bg-live/10 text-live",
  action: "border-stale/50 bg-stale/10 text-stale",
  minor: "border-sev-minor/50 bg-sev-minor/10 text-sev-minor",
  moderate: "border-sev-moderate/50 bg-sev-moderate/10 text-sev-moderate",
  major: "border-sev-extreme/50 bg-sev-extreme/10 text-sev-extreme",
};

function localDateTime(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

export function WaterLevelGuide({
  stage,
  thresholds,
  impacts,
  localImpactSites,
  forecast,
}: {
  stage: number | null;
  thresholds: FloodThresholds | null | undefined;
  impacts: FloodImpact[] | undefined;
  localImpactSites: LocalImpactSite[] | undefined;
  forecast: Forecast | null;
}) {
  const category = categoryForStage(stage, thresholds);
  const next = nextThreshold(stage, thresholds);
  const crest = forecastCrest(forecast);
  const crossing = firstForecastCrossing(forecast, next?.value);
  const impactStage = Math.max(stage ?? 0, crest?.value ?? 0);
  const impact = relevantImpact(impacts, impactStage);

  return (
    <section
      aria-labelledby="level-guide-heading"
      className="space-y-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            What this level means
          </p>
          <h2 id="level-guide-heading" className="mt-1 text-xl font-semibold">
            Plain-language water level guide
          </h2>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-sm font-semibold ${CATEGORY_STYLE[category]}`}
        >
          {CATEGORY_LABELS[category]}
        </span>
      </div>

      <p className="text-sm text-muted-foreground">{CATEGORY_EXPLANATIONS[category]}</p>

      <div className="grid gap-3 sm:grid-cols-3">
        <GuideValue
          label="Current gauge height"
          value={stage == null ? "Not available" : `${stage.toFixed(2)} ft`}
          help="Height above this gauge's local reference point—not water depth on a road."
        />
        <GuideValue
          label="Next official threshold"
          value={
            next
              ? `${next.value.toFixed(1)} ft · ${next.category}`
              : thresholds
                ? "No higher category"
                : "Not published"
          }
          help={
            next
              ? `${next.distance.toFixed(2)} ft above the latest reading.`
              : "Thresholds differ at every gauge."
          }
        />
        <GuideValue
          label="Official forecast crest"
          value={crest ? `${crest.value.toFixed(2)} ft` : "No forecast available"}
          help={
            crest
              ? `Highest supplied forecast point: ${localDateTime(crest.valid_at)}.`
              : "Many gauges do not receive routine forecasts."
          }
        />
      </div>

      {crossing && next && (
        <div className="rounded-lg border border-stale/40 bg-stale/10 p-4">
          <p className="font-semibold text-stale">Forecast may reach {next.category} stage</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The current official forecast first reaches {next.value.toFixed(1)} ft around{" "}
            {localDateTime(crossing.valid_at)}. Forecasts can change; use this as an early heads-up.
          </p>
        </div>
      )}

      {impact && (
        <div className="rounded-lg border border-border bg-secondary/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">
              Official local impact near {impact.stage.toFixed(1)} ft
            </h3>
            <a
              className="text-xs text-primary underline"
              href={impact.source_url}
              target="_blank"
              rel="noreferrer"
            >
              NOAA source ↗
            </a>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{impact.statement}</p>
        </div>
      )}

      {localImpactSites && localImpactSites.length > 0 && (
        <div>
          <h3 className="font-semibold">Places tied to this gauge</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            These are verified references, not a declaration that a road is open or safe.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {localImpactSites.map((site) => {
              const expected = impactStage >= site.threshold_stage;
              return (
                <article
                  key={site.impact_site_id}
                  className="rounded-lg border border-border bg-background/40 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-medium">{site.name}</h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${expected ? "bg-stale/15 text-stale" : "bg-secondary text-muted-foreground"}`}
                    >
                      {expected ? "level may be reached" : `reference ${site.threshold_stage} ft`}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    {site.description}
                  </p>
                  <a
                    href={site.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs text-primary underline"
                  >
                    Verification source ↗
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <details className="rounded-lg border border-border px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">How to read the graph and numbers</summary>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li>
            <strong className="text-foreground">Gauge height</strong> is measured from a local
            reference point. Values cannot be compared directly between different gauges.
          </li>
          <li>
            <strong className="text-foreground">Observed</strong> is what the USGS sensor reported.
            It may be provisional and later corrected.
          </li>
          <li>
            <strong className="text-foreground">Forecast</strong> is NOAA's official prediction. A
            dashed line is a forecast, not a measurement.
          </li>
          <li>
            <strong className="text-foreground">Data gaps</strong> are left blank. FloodTrack does
            not invent readings between missing observations.
          </li>
        </ul>
      </details>
    </section>
  );
}

function GuideValue({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-mono text-lg font-semibold">{value}</p>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{help}</p>
    </div>
  );
}
