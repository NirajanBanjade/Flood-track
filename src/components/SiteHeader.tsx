import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { healthQuery } from "@/lib/queries";

const nav = [
  { to: "/", label: "Gauges" },
  { to: "/my-places", label: "My places" },
  { to: "/alerts", label: "Alerts" },
  { to: "/about", label: "About & sources" },
] as const;

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-[1000]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden className="text-primary">
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              d="M2 15c3 0 3-2 6-2s3 2 6 2 3-2 6-2M2 20c3 0 3-2 6-2s3 2 6 2 3-2 6-2M12 3v7m-3-3 3 3 3-3"
            />
          </svg>
          FloodTrack
          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            PILOT · TX
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-1 text-sm">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-foreground" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function Disclaimer() {
  const { data } = useQuery(healthQuery());
  const demo = data?.data_mode === "mock";
  return (
    <div role="note" className="border-b border-stale/30 bg-stale/10 text-stale">
      <p className="mx-auto max-w-7xl px-4 py-2 text-xs">
        <strong>Informational only, not an official emergency warning service.</strong> Always
        follow{" "}
        <a
          className="underline"
          href="https://www.weather.gov/ewx/"
          target="_blank"
          rel="noreferrer"
        >
          National Weather Service
        </a>{" "}
        and local emergency management.{" "}
        {demo && (
          <>
            <span className="font-mono">DEMO DATA</span>: readings shown are synthetic until live
            sources are connected.
          </>
        )}
      </p>
    </div>
  );
}
