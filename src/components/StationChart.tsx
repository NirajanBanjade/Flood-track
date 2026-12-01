import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { FloodThresholds, Forecast, Observation } from "@/lib/domain/types";

const GAP_MS = 60 * 60 * 1000;

interface Point {
  t: number;
  observed?: number | null;
  forecast?: number | null;
}

/** Observed readings only; gaps > 1h break the line and are shaded + labeled (PRD F03). */
export function StationChart({
  observations,
  forecast,
  unit,
  thresholds,
}: {
  observations: Observation[];
  forecast?: Forecast | null;
  unit: string;
  thresholds?: FloodThresholds | null;
}) {
  const points: Point[] = [];
  const gaps: [number, number][] = [];
  observations.forEach((o, i) => {
    const t = new Date(o.observed_at).getTime();
    if (i > 0) {
      const prev = new Date(observations[i - 1]!.observed_at).getTime();
      if (t - prev > GAP_MS) {
        gaps.push([prev, t]);
        points.push({ t: prev + 1, observed: null });
      }
    }
    points.push({ t, observed: o.value });
  });
  const now = Date.now();
  forecast?.points.forEach((p) =>
    points.push({ t: new Date(p.valid_at).getTime(), forecast: p.value }),
  );
  if (forecast && observations.length) {
    const last = observations.at(-1)!;
    points.push({ t: new Date(last.observed_at).getTime() + 1, forecast: last.value });
  }
  points.sort((a, b) => a.t - b.t);
  const values = points
    .flatMap((point) => [point.observed, point.forecast])
    .filter((value): value is number => value != null);
  const dataMax = Math.max(...values, 0);
  const thresholdLines = thresholds
    ? (
        [
          ["Action", thresholds.action, "var(--color-stale)"],
          ["Minor", thresholds.minor, "var(--color-sev-minor)"],
          ["Moderate", thresholds.moderate, "var(--color-sev-moderate)"],
          ["Major", thresholds.major, "var(--color-sev-extreme)"],
        ] as const
      ).filter(
        (line, index, all) =>
          line[1] != null &&
          (line[1] <= dataMax ||
            !all.slice(0, index).some((earlier) => earlier[1] != null && earlier[1]! > dataMax)),
      )
    : [];

  const fmt = (t: number) =>
    new Date(t).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label={`River observations${forecast ? " and official forecast" : ""} in ${unit}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            scale="time"
            tickFormatter={(t) =>
              new Date(t).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                hour: "2-digit",
              })
            }
            stroke="var(--color-muted-foreground)"
            fontSize={11}
          />
          <YAxis
            stroke="var(--color-muted-foreground)"
            fontSize={11}
            width={56}
            label={{
              value: unit,
              angle: -90,
              position: "insideLeft",
              fill: "var(--color-muted-foreground)",
              fontSize: 11,
            }}
            domain={["auto", "auto"]}
          />
          <Tooltip
            contentStyle={{
              background: "var(--color-popover)",
              border: "1px solid var(--color-border)",
              borderRadius: 6,
              fontSize: 12,
            }}
            labelFormatter={(t) => fmt(Number(t))}
            formatter={(v, n) => [
              `${v} ${unit}`,
              n === "observed" ? "Observed (USGS)" : "Forecast (NOAA)",
            ]}
          />
          <Legend
            formatter={(v) => (v === "observed" ? "Observed (USGS)" : "Official forecast (NOAA)")}
            wrapperStyle={{ fontSize: 12 }}
          />
          {gaps.map(([a, b]) => (
            <ReferenceArea
              key={a}
              x1={a}
              x2={b}
              fill="var(--color-stale)"
              fillOpacity={0.12}
              label={{
                value: "Data gap",
                fill: "var(--color-stale)",
                fontSize: 10,
                position: "insideTop",
              }}
            />
          ))}
          {forecast && (
            <ReferenceLine
              x={now}
              stroke="var(--color-muted-foreground)"
              strokeDasharray="4 4"
              label={{ value: "now", fill: "var(--color-muted-foreground)", fontSize: 10 }}
            />
          )}
          {thresholdLines.map(([label, value, color]) => (
            <ReferenceLine
              key={label}
              y={value!}
              ifOverflow="extendDomain"
              stroke={color}
              strokeDasharray="3 3"
              label={{
                value: `${label} ${value} ft`,
                fill: color,
                fontSize: 10,
                position: "insideTopRight",
              }}
            />
          ))}
          <Line
            type="monotone"
            dataKey="observed"
            stroke="var(--color-chart-1)"
            dot={false}
            strokeWidth={2}
            connectNulls={false}
            isAnimationActive={false}
          />
          {forecast && (
            <Line
              type="monotone"
              dataKey="forecast"
              stroke="var(--color-forecast)"
              strokeDasharray="6 4"
              dot={false}
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
