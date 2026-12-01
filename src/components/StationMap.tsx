import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { StationSummary } from "@/lib/domain/types";
import { freshnessOf } from "@/lib/freshness";
import { CATEGORY_LABELS } from "@/lib/water-level";

// Browser-only module: loaded via React.lazy behind <ClientOnly>.
export default function StationMap({ stations }: { stations: StationSummary[] }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView([29.9, -98.0], 8);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!layer.current || !map.current) return;
    layer.current.clearLayers();
    const css = getComputedStyle(document.documentElement);
    const color = {
      live: css.getPropertyValue("--live"),
      stale: css.getPropertyValue("--stale"),
      unavailable: css.getPropertyValue("--unavailable"),
    };
    stations.forEach((s) => {
      const f = freshnessOf(s.last_observed_at);
      const stage = s.latest.find((item) => item.parameter_code === "00065")?.observation;
      const category = s.water_level_category ? CATEGORY_LABELS[s.water_level_category] : null;
      const detail = [stage ? `${stage.value.toFixed(2)} ${stage.unit}` : null, category, f]
        .filter(Boolean)
        .join(" · ");
      L.circleMarker([s.lat, s.lon], {
        radius: 7,
        color: color[f],
        fillColor: color[f],
        fillOpacity: 0.7,
        weight: 2,
      })
        .bindTooltip(`${s.name}<br>${detail}`)
        .on("click", () => navigate({ to: "/stations/$id", params: { id: s.station_id } }))
        .addTo(layer.current!);
    });
    if (stations.length)
      map.current.fitBounds(L.latLngBounds(stations.map((s) => [s.lat, s.lon])), {
        padding: [30, 30],
        maxZoom: 11,
      });
  }, [stations, navigate]);

  return (
    <div
      ref={el}
      className="h-full min-h-[320px] w-full rounded-lg"
      role="img"
      aria-label="Map of monitored gauges; use the list for keyboard access"
    />
  );
}
