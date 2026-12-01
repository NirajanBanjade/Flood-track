import { useState } from "react";
import type { StationSummary } from "@/lib/domain/types";
import { useSavedPlaces } from "@/lib/saved-places";

export function SavePlacePanel({ station }: { station: StationSummary }) {
  const { places, save, remove, setThreshold } = useSavedPlaces();
  const saved = places.find((place) => place.station_id === station.station_id);
  const [threshold, setThresholdInput] = useState("");

  if (!saved) {
    return (
      <button
        type="button"
        onClick={() =>
          save({ station_id: station.station_id, name: station.name, river: station.river })
        }
        className="rounded-md border border-primary/50 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/20"
      >
        ☆ Save this gauge
      </button>
    );
  }

  const displayedThreshold = threshold || (saved.custom_threshold?.toString() ?? "");

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 p-2">
      <span className="px-1 text-sm font-medium text-primary">★ Saved</span>
      {station.supported_parameters.includes("00065") && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Alert me at
          <input
            type="number"
            min="0"
            step="0.1"
            value={displayedThreshold}
            onChange={(event) => setThresholdInput(event.target.value)}
            onBlur={() => {
              const value = Number(displayedThreshold);
              setThreshold(
                station.station_id,
                displayedThreshold && Number.isFinite(value) ? value : null,
              );
              setThresholdInput("");
            }}
            className="w-20 rounded border border-input bg-background px-2 py-1 font-mono text-foreground"
            aria-label="Personal gauge-height threshold in feet"
          />
          ft
        </label>
      )}
      <button
        type="button"
        onClick={() => remove(station.station_id)}
        className="px-1 text-xs text-muted-foreground underline hover:text-foreground"
      >
        Remove
      </button>
    </div>
  );
}
