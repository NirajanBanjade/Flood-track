import {
  PARAMETERS,
  type Alert,
  type Forecast,
  type IngestionRun,
  type Observation,
  type ParameterCode,
  type Provider,
} from "../domain/types";
import { OFFLINE_STATION, RISING_STATIONS, STALE_STATION } from "./stations";

// Deterministic generators (seeded) — no Math.random so SSR & client agree.
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STEP_MS = 15 * 60 * 1000;
const floorStep = (t: number) => Math.floor(t / STEP_MS) * STEP_MS;

function stageAt(stationId: string, t: number, now: number): number {
  const h = hash(stationId);
  const base = 2 + (h % 600) / 100; // 2–8 ft
  const diurnal = Math.sin((t / 3600000 / 24) * 2 * Math.PI + (h % 7)) * 0.15;
  const slow = Math.sin((t / 3600000 / 96) * 2 * Math.PI + (h % 11)) * 0.4;
  let pulse = 0;
  if (RISING_STATIONS.includes(stationId)) {
    const hoursAgo = (now - t) / 3600000;
    // rising limb over the last ~10 h
    pulse = hoursAgo < 10 ? (10 - hoursAgo) * 0.55 : 0;
  }
  return Math.max(0.3, base + diurnal + slow + pulse);
}

export function generateObservations(
  stationId: string,
  parameter: ParameterCode,
  windowHours: number,
  now = Date.now(),
): Observation[] {
  if (stationId === OFFLINE_STATION) {
    // Only very old data, to exercise "unavailable".
    now = now - 3 * 24 * 3600000;
  }
  const end = floorStep(stationId === STALE_STATION ? now - 3 * 3600000 : now - 10 * 60000);
  const start = floorStep(now - windowHours * 3600000);
  const r = rng(hash(stationId + parameter));
  const gapStart = end - (30 + (hash(stationId) % 60)) * 3600000; // a 2.5 h gap
  const gapEnd = gapStart + 2.5 * 3600000;
  const hasGap = hash(stationId) % 3 === 0;
  const out: Observation[] = [];
  for (let t = start; t <= end; t += STEP_MS) {
    if (hasGap && t >= gapStart && t < gapEnd) continue;
    const stage = stageAt(stationId, t, now) + (r() - 0.5) * 0.04;
    const value = parameter === "00065" ? round(stage, 2) : Math.round(18 * Math.pow(stage, 2.2));
    out.push({
      station_id: stationId,
      parameter_code: parameter,
      observed_at: new Date(t).toISOString(),
      value,
      unit: PARAMETERS[parameter].unit,
      quality_code: "P",
      source: "USGS",
      ingested_at: new Date(t + 6 * 60000).toISOString(),
    });
  }
  return out;
}

export function generateForecast(
  stationId: string,
  gaugeId: string,
  parameter: ParameterCode,
  now = Date.now(),
): Forecast {
  const issued = Math.floor(now / (6 * 3600000)) * 6 * 3600000;
  const last = stageAt(stationId, floorStep(now), now);
  const rising = RISING_STATIONS.includes(stationId);
  const points = [];
  for (let i = 1; i <= 72; i += 3) {
    const t = floorStep(now) + i * 3600000;
    const crest = rising ? 3.5 * Math.exp(-Math.pow((i - 12) / 14, 2)) : 0;
    const stage = Math.max(0.3, last + crest - (rising ? 0 : i * 0.005));
    points.push({
      valid_at: new Date(t).toISOString(),
      value: parameter === "00065" ? round(stage, 2) : Math.round(18 * Math.pow(stage, 2.2)),
    });
  }
  return {
    gauge_id: gaugeId,
    parameter_code: parameter,
    issued_at: new Date(issued).toISOString(),
    unit: PARAMETERS[parameter].unit,
    points,
    source_url: `https://water.noaa.gov/gauges/${gaugeId.toLowerCase()}`,
  };
}

export function generateAlerts(now = Date.now()): Alert[] {
  const h = (n: number) => new Date(now + n * 3600000).toISOString();
  return [
    {
      official_alert_id: "urn:oid:2.49.0.1.840.0.demo-flw-1",
      event: "Flood Warning",
      severity: "Severe",
      headline: "Flood Warning issued for the Blanco River at Wimberley (DEMO)",
      description:
        "DEMO TEXT — The National Weather Service has issued a Flood Warning for the Blanco River at Wimberley. Minor flooding is forecast. The river is expected to rise above flood stage this evening and crest near 13 feet. Turn around, don't drown.",
      area_desc: "Hays, TX",
      counties: ["Hays"],
      sent: h(-2),
      onset: h(-2),
      expires: h(20),
      source_url: "https://alerts.weather.gov/",
    },
    {
      official_alert_id: "urn:oid:2.49.0.1.840.0.demo-ffa-1",
      event: "Flood Watch",
      severity: "Moderate",
      headline: "Flood Watch for Comal, Hays, Travis and Kendall counties (DEMO)",
      description:
        "DEMO TEXT — Excessive runoff from 2 to 4 inches of rain may result in flooding of rivers, creeks, streams, and other low-lying and flood-prone locations.",
      area_desc: "Comal; Hays; Travis; Kendall, TX",
      counties: ["Comal", "Hays", "Travis", "Kendall"],
      sent: h(-5),
      onset: h(-1),
      expires: h(30),
      source_url: "https://alerts.weather.gov/",
    },
    {
      official_alert_id: "urn:oid:2.49.0.1.840.0.demo-fla-1",
      event: "Flood Advisory",
      severity: "Minor",
      headline: "Flood Advisory for urban areas in Bexar County (DEMO)",
      description:
        "DEMO TEXT — Urban and small stream flooding caused by heavy rain is expected in low-lying areas.",
      area_desc: "Bexar, TX",
      counties: ["Bexar"],
      sent: h(-1),
      onset: h(-1),
      expires: h(4),
      source_url: "https://alerts.weather.gov/",
    },
  ];
}

const POLL_MIN: Record<Provider, number> = { USGS: 15, NOAA: 30, NWS: 10 };
export { POLL_MIN };

export function generateRuns(now = Date.now()): IngestionRun[] {
  const runs: IngestionRun[] = [];
  (Object.keys(POLL_MIN) as Provider[]).forEach((source) => {
    const r = rng(hash(source));
    const every = POLL_MIN[source] * 60000;
    // NOAA feed is "delayed" in the demo to show a stale-feed warning.
    const lastStart = Math.floor(now / every) * every - (source === "NOAA" ? 95 * 60000 : 0);
    for (let i = 0; i < 12; i++) {
      const start = lastStart - i * every;
      const roll = r();
      const status = roll < 0.08 ? "failed" : roll < 0.15 ? "partial" : "success";
      const dur = 3 + r() * (source === "USGS" ? 20 : 8);
      const fetched =
        status === "failed" ? 0 : Math.round((source === "USGS" ? 80 : 20) + r() * 40);
      runs.push({
        run_id: `${source.toLowerCase()}-${new Date(start).toISOString().slice(0, 16).replace(/[-:T]/g, "")}`,
        source,
        started_at: new Date(start).toISOString(),
        finished_at: new Date(start + dur * 1000).toISOString(),
        fetched_count: fetched,
        inserted_count: status === "failed" ? 0 : Math.round(fetched * (0.6 + r() * 0.4)),
        status,
        error_category:
          status === "failed"
            ? r() < 0.5
              ? "http_5xx"
              : "timeout"
            : status === "partial"
              ? "schema_validation"
              : null,
      });
    }
  });
  return runs.sort((a, b) => b.started_at.localeCompare(a.started_at));
}

function round(n: number, d: number) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
