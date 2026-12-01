import type { Alert, AlertSeverity } from "@/lib/domain/types";
import { formatUtc } from "@/lib/freshness";

const SEV: Record<AlertSeverity, { cls: string; icon: string }> = {
  Extreme: { cls: "border-sev-extreme text-sev-extreme", icon: "▲▲" },
  Severe: { cls: "border-sev-severe text-sev-severe", icon: "▲" },
  Moderate: { cls: "border-sev-moderate text-sev-moderate", icon: "◆" },
  Minor: { cls: "border-sev-minor text-sev-minor", icon: "●" },
  Unknown: { cls: "border-muted-foreground text-muted-foreground", icon: "?" },
};

export function AlertCard({ alert, compact = false }: { alert: Alert; compact?: boolean }) {
  const s = SEV[alert.severity];
  return (
    <article className={`rounded-lg border-l-4 bg-card p-4 ${s.cls.split(" ")[0]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded border px-1.5 py-0.5 font-mono text-xs ${s.cls}`}>
          <span aria-hidden>{s.icon} </span>
          {alert.severity}
        </span>
        <h3 className="font-semibold">{alert.event}</h3>
        <span className="text-xs text-muted-foreground">· {alert.area_desc}</span>
      </div>
      <p className="mt-1 text-sm">{alert.headline}</p>
      {!compact && (
        <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
          {alert.description}
        </p>
      )}
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
        <div>
          <dt className="inline">Issued </dt>
          <dd className="inline">{formatUtc(alert.sent)}</dd>
        </div>
        <div>
          <dt className="inline">Expires </dt>
          <dd className="inline">{formatUtc(alert.expires)}</dd>
        </div>
        <div>
          <dt className="inline">Source </dt>
          <dd className="inline">NWS</dd>
        </div>
      </dl>
      <a
        href={alert.source_url}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-block text-xs text-primary underline"
      >
        Official NWS alert ↗
      </a>
    </article>
  );
}
