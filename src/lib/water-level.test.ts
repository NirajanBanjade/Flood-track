import { describe, expect, it } from "vitest";
import {
  categoryForStage,
  firstForecastCrossing,
  forecastCrest,
  nextThreshold,
} from "./water-level";

const thresholds = { unit: "ft" as const, action: 10, minor: 13, moderate: 17, major: 26 };

describe("water level interpretation", () => {
  it("keeps official flood categories separate and gauge-specific", () => {
    expect(categoryForStage(9.9, thresholds)).toBe("below_action");
    expect(categoryForStage(10, thresholds)).toBe("action");
    expect(categoryForStage(17.1, thresholds)).toBe("moderate");
    expect(nextThreshold(12, thresholds)).toEqual({ category: "minor", value: 13, distance: 1 });
  });

  it("finds the official forecast crest and first threshold crossing", () => {
    const forecast = {
      gauge_id: "WMBT2",
      parameter_code: "00065" as const,
      issued_at: "2026-12-01T12:00:00Z",
      unit: "ft",
      source_url: "https://water.noaa.gov/gauges/wmbt2",
      points: [
        { valid_at: "2026-12-01T13:00:00Z", value: 9 },
        { valid_at: "2026-12-01T14:00:00Z", value: 10.2 },
        { valid_at: "2026-12-01T15:00:00Z", value: 10.1 },
      ],
    };
    expect(forecastCrest(forecast)?.value).toBe(10.2);
    expect(firstForecastCrossing(forecast, 10)?.valid_at).toBe("2026-12-01T14:00:00Z");
  });
});
