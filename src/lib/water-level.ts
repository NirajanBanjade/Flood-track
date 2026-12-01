import type { FloodImpact, FloodThresholds, Forecast, WaterLevelCategory } from "./domain/types";

export const CATEGORY_LABELS: Record<WaterLevelCategory, string> = {
  unknown: "Category unavailable",
  below_action: "Below published flood threshold",
  action: "Action stage",
  minor: "Minor flooding",
  moderate: "Moderate flooding",
  major: "Major flooding",
};

export const CATEGORY_EXPLANATIONS: Record<WaterLevelCategory, string> = {
  unknown: "This gauge does not have complete official flood thresholds.",
  below_action: "The river is below the first official threshold published for this gauge.",
  action: "Conditions deserve closer attention. Some low areas may already be affected.",
  minor: "Low-lying property, secondary roads, parks, or crossings may be affected.",
  moderate: "More roads and structures may be affected. Follow official instructions closely.",
  major: "Serious, widespread impacts are possible. Follow official emergency instructions.",
};

export function categoryForStage(
  stage: number | null | undefined,
  thresholds: FloodThresholds | null | undefined,
): WaterLevelCategory {
  if (stage == null || !thresholds) return "unknown";
  if (thresholds.major != null && stage >= thresholds.major) return "major";
  if (thresholds.moderate != null && stage >= thresholds.moderate) return "moderate";
  if (thresholds.minor != null && stage >= thresholds.minor) return "minor";
  if (thresholds.action != null && stage >= thresholds.action) return "action";
  return "below_action";
}

export function thresholdsForStation(station: {
  flood_thresholds?: FloodThresholds | null;
  minor_flood_stage?: number | null;
}): FloodThresholds | null {
  return (
    station.flood_thresholds ??
    (station.minor_flood_stage != null
      ? {
          unit: "ft",
          action: null,
          minor: station.minor_flood_stage,
          moderate: null,
          major: null,
        }
      : null)
  );
}

export function nextThreshold(
  stage: number | null | undefined,
  thresholds: FloodThresholds | null | undefined,
) {
  if (stage == null || !thresholds) return null;
  const ordered = [
    ["action", thresholds.action],
    ["minor", thresholds.minor],
    ["moderate", thresholds.moderate],
    ["major", thresholds.major],
  ] as const;
  const next = ordered.find(([, value]) => value != null && value > stage);
  return next?.[1] == null
    ? null
    : { category: next[0], value: next[1], distance: next[1] - stage };
}

export function forecastCrest(forecast: Forecast | null | undefined) {
  if (!forecast?.points.length) return null;
  return forecast.points.reduce((highest, point) =>
    point.value > highest.value ? point : highest,
  );
}

export function firstForecastCrossing(
  forecast: Forecast | null | undefined,
  threshold: number | null | undefined,
) {
  if (!forecast || threshold == null) return null;
  return forecast.points.find((point) => point.value >= threshold) ?? null;
}

export function relevantImpact(
  impacts: FloodImpact[] | undefined,
  stage: number | null | undefined,
) {
  if (!impacts?.length || stage == null) return null;
  const sorted = [...impacts].sort((a, b) => a.stage - b.stage);
  const reached = sorted.filter((impact) => impact.stage <= stage).at(-1);
  return reached ?? sorted[0] ?? null;
}
