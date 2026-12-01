import { freshnessOf, formatAge } from "@/lib/freshness";

const STYLE = {
  live: { cls: "border-live/40 bg-live/10 text-live", icon: "●", label: "Live" },
  stale: { cls: "border-stale/40 bg-stale/10 text-stale", icon: "◐", label: "Stale" },
  unavailable: {
    cls: "border-unavailable/40 bg-unavailable/10 text-unavailable",
    icon: "○",
    label: "Unavailable",
  },
};

export function FreshnessBadge({
  observedAt,
  showAge = true,
}: {
  observedAt: string | null | undefined;
  showAge?: boolean;
}) {
  const f = freshnessOf(observedAt);
  const s = STYLE[f];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${s.cls}`}
    >
      <span aria-hidden>{s.icon}</span>
      {s.label}
      {showAge && observedAt && <span className="opacity-75">· {formatAge(observedAt)}</span>}
    </span>
  );
}
