import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { alertsQuery } from "@/lib/queries";
import { AlertCard } from "@/components/AlertCard";

export const Route = createFileRoute("/alerts")({
  head: () => ({
    meta: [
      { title: "Active flood alerts — FloodTrack" },
      {
        name: "description",
        content:
          "Active flood-related National Weather Service alerts for the Texas pilot region, with original agency text and links.",
      },
      { property: "og:title", content: "Active flood alerts — FloodTrack" },
      {
        property: "og:description",
        content: "Official NWS flood warnings, watches and advisories for Central Texas.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(alertsQuery()),
  component: AlertsPage,
});

function AlertsPage() {
  const { data } = useSuspenseQuery(alertsQuery());
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Active official alerts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Flood-related alerts from the National Weather Service for Texas. Text is shown as issued
          by the agency; open the official link for the authoritative version.
        </p>
      </div>
      {data.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-center text-muted-foreground">
          No active flood-related alerts.
        </p>
      ) : (
        <div className="space-y-3">
          {data.map((a) => (
            <AlertCard key={a.official_alert_id} alert={a} />
          ))}
        </div>
      )}
    </div>
  );
}
