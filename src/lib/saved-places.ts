import { useEffect, useState } from "react";

const STORAGE_KEY = "floodtrack.saved-places.v1";
const CHANGE_EVENT = "floodtrack:saved-places-change";

export interface SavedPlace {
  station_id: string;
  name: string;
  river: string;
  custom_threshold: number | null;
}

function read(): SavedPlace[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is SavedPlace =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as SavedPlace).station_id === "string" &&
        typeof (item as SavedPlace).name === "string",
    );
  } catch {
    return [];
  }
}

function write(places: SavedPlace[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(places));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useSavedPlaces() {
  const [places, setPlaces] = useState<SavedPlace[]>([]);

  useEffect(() => {
    const refresh = () => setPlaces(read());
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return {
    places,
    save(place: Omit<SavedPlace, "custom_threshold">) {
      const current = read();
      if (current.some((item) => item.station_id === place.station_id)) return;
      write([...current, { ...place, custom_threshold: null }]);
    },
    remove(stationId: string) {
      write(read().filter((item) => item.station_id !== stationId));
    },
    setThreshold(stationId: string, threshold: number | null) {
      write(
        read().map((item) =>
          item.station_id === stationId ? { ...item, custom_threshold: threshold } : item,
        ),
      );
    },
  };
}
