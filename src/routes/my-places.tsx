import { Link, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { stationsQuery } from "@/lib/queries";
import { useSavedPlaces } from "@/lib/saved-places";
import { CATEGORY_LABELS, categoryForStage, thresholdsForStation } from "@/lib/water-level";
import { FreshnessBadge } from "@/components/FreshnessBadge";

export const Route = createFileRoute("/my-places")({
  head: () => ({
    meta: [
      { title: "My places — FloodTrack" },
      { name: "description", content: "Saved river gauges and personal water-level thresholds." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(stationsQuery()),
  component: MyPlaces,
});

function MyPlaces() {
  const { data: stations } = useSuspenseQuery(stationsQuery());
  const { places, remove, setThreshold } = useSavedPlaces();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Personal dashboard
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">My places</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Save the gauges that matter to you and optionally set a personal heads-up level. Saved
          places stay in this browser and are not uploaded.
        </p>
      </header>

      {places.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
          <p className="font-semibold">No saved gauges yet</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Open a station and choose “Save this gauge.”
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            Browse gauges
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {places.map((place) => {
            const station = stations.find((item) => item.station_id === place.station_id);
            if (!station) return null;
            const stage =
              station.latest.find((item) => item.parameter_code === "00065")?.observation?.value ??
              null;
            const category = categoryForStage(stage, thresholdsForStation(station));
            const personalDistance =
              stage != null && place.custom_threshold != null
                ? place.custom_threshold - stage
                : null;
            return (
              <article
                key={place.station_id}
                className="rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to="/stations/$id"
                      params={{ id: station.station_id }}
                      className="text-lg font-semibold hover:text-primary"
                    >
                      {station.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {station.river} · {station.county} County
                    </p>
                  </div>
                  <FreshnessBadge observedAt={station.last_observed_at} showAge={false} />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-background/50 p-3">
                    <p className="text-xs text-muted-foreground">Current height</p>
                    <p className="mt-1 font-mono text-2xl font-semibold">
                      {stage == null ? "—" : `${stage.toFixed(2)} ft`}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {CATEGORY_LABELS[category]}
                    </p>
                  </div>
                  <div className="rounded-lg bg-background/50 p-3">
                    <p className="text-xs text-muted-foreground">Your heads-up level</p>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      defaultValue={place.custom_threshold ?? ""}
                      onBlur={(event) => {
                        const value = Number(event.target.value);
                        setThreshold(
                          place.station_id,
                          event.target.value && Number.isFinite(value) ? value : null,
                        );
                      }}
                      placeholder="Set feet"
                      aria-label={`Personal threshold for ${station.name}`}
                      className="mt-1 w-full rounded border border-input bg-background px-2 py-1.5 font-mono"
                    />
                    {personalDistance != null && (
                      <p
                        className={`mt-1 text-xs ${personalDistance <= 0 ? "font-semibold text-sev-severe" : "text-muted-foreground"}`}
                      >
                        {personalDistance <= 0
                          ? "Threshold reached"
                          : `${personalDistance.toFixed(2)} ft below your level`}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <Link
                    to="/stations/$id"
                    params={{ id: station.station_id }}
                    className="text-sm text-primary underline"
                  >
                    View explanation and forecast
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove(place.station_id)}
                    className="text-xs text-muted-foreground underline hover:text-foreground"
                  >
                    Remove
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="rounded-lg border border-stale/30 bg-stale/10 p-3 text-xs text-muted-foreground">
        Personal thresholds are informational reminders, not emergency alerts. Keep official NWS
        alerts enabled and never use a gauge reading alone to decide whether a road is passable.
      </p>
    </div>
  );
}
