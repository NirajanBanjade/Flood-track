// Freshness rules (PRD F07): old or missing data is never presented as live.
export type Freshness = "live" | "stale" | "unavailable";

export const LIVE_MAX_MIN = 60; // agency publishes ~15 min; allow lag
export const STALE_MAX_MIN = 24 * 60; // older than this => unavailable

export function freshnessOf(observedAt: string | null | undefined, now = Date.now()): Freshness {
  if (!observedAt) return "unavailable";
  const ageMin = (now - new Date(observedAt).getTime()) / 60000;
  if (ageMin <= LIVE_MAX_MIN) return "live";
  if (ageMin <= STALE_MAX_MIN) return "stale";
  return "unavailable";
}

export function formatAge(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const min = Math.round((now - new Date(iso).getTime()) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export function formatUtc(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
}
