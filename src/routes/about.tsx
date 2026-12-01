import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About & data sources — FloodTrack" },
      {
        name: "description",
        content:
          "How FloodTrack combines USGS observations, NOAA forecasts and NWS alerts, and what it is not.",
      },
      { property: "og:title", content: "About & data sources — FloodTrack" },
      {
        property: "og:description",
        content: "Measured data vs. agency forecasts vs. official alerts, explained.",
      },
    ],
  }),
  component: About,
});

const sources = [
  {
    name: "USGS Water Data (OGC API)",
    use: "Measured gauge height (00065) and streamflow (00060)",
    poll: "every 15 min",
    url: "https://api.waterdata.usgs.gov/docs/ogcapi",
  },
  {
    name: "NOAA National Water Prediction Service",
    use: "Official river forecasts (verified gauges only)",
    poll: "every 30 min",
    url: "https://api.water.noaa.gov/nwps/v1/docs/",
  },
  {
    name: "NWS Alerts API",
    use: "Active flood warnings, watches, advisories",
    poll: "every 10 min",
    url: "https://www.weather.gov/documentation/services-web-alerts",
  },
];

function About() {
  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">About FloodTrack</h1>
        <p className="mt-2 text-muted-foreground">
          River measurements, forecasts and flood warnings are published by separate government
          systems. FloodTrack puts them side by side for the Central Texas pilot region, and is
          clear about where each number comes from and how old it is.
        </p>
      </header>

      <section className="rounded-lg border border-sev-severe/50 bg-sev-severe/10 p-4">
        <h2 className="font-semibold text-sev-severe">▲ Safety position</h2>
        <p className="mt-1 text-sm">
          FloodTrack is an informational companion. It is <strong>not</strong> an official emergency
          notification service and does not produce flood-danger scores or safety recommendations.
          Follow the National Weather Service and your local emergency management. Turn around,
          don't drown.
        </p>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        {[
          [
            "Measured",
            "What a gauge reported, with the agency's observation time. Never interpolated across gaps.",
          ],
          [
            "Forecast",
            "Issued by NOAA, shown separately with its issue time — only where the gauge match is verified.",
          ],
          ["Alert", "Official NWS text and links. Coverage is by county/zone, not nearest gauge."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-lg border border-border bg-card p-4">
            <h3 className="font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">What FloodTrack adds</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="font-semibold">Plain-language levels</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Official thresholds, forecast crests, and local impact statements are placed beside
              the reading so a number such as 10 feet has context.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="font-semibold">Your places</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Save important gauges and personal heads-up levels. These preferences stay in your
              browser and are not uploaded.
            </p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Freshness labels</h2>
        <ul className="space-y-1 text-sm">
          <li>
            <span className="text-live">● Live</span> — observed within the last 60 minutes
          </li>
          <li>
            <span className="text-stale">◐ Stale</span> — older than 60 minutes; may not reflect
            current conditions
          </li>
          <li>
            <span className="text-unavailable">○ Unavailable</span> — no reading in 24 hours; no
            value is shown
          </li>
        </ul>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Data sources</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-3">Source</th>
                <th className="p-3">Used for</th>
                <th className="p-3">Polling</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.name} className="border-t border-border">
                  <td className="p-3">
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      {s.name}
                    </a>
                  </td>
                  <td className="p-3">{s.use}</td>
                  <td className="p-3 font-mono text-xs">{s.poll}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Polling intervals are FloodTrack choices, not a promise that agencies publish that often.
        </p>
      </section>
    </article>
  );
}
