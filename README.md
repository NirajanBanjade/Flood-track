# FloodTrack

FloodTrack is a near-real-time river gauge dashboard for a Central Texas pilot region. It brings USGS observations, NOAA/NWPS forecasts, and National Weather Service flood alerts into one responsive web application.

The project runs in two modes:

- **Mock mode (default):** deterministic sample data with no accounts, cloud resources, or environment variables required.
- **SQL mode:** the web app reads live, normalized data from the companion Azure Functions API backed by Azure SQL.

> [!CAUTION]
> FloodTrack is an informational tool, not an emergency warning system. Readings may be provisional, delayed, or unavailable. Follow official NWS alerts and local emergency guidance, and never use a gauge reading alone to decide whether a flooded road is passable.

## What you can do

- Browse and search approximately 20 curated Central Texas USGS gauges.
- View gauge height (`00065`) and streamflow (`00060`) readings.
- Compare 24-hour and 7-day observation histories.
- See reading freshness, short-term changes, trends, and station-specific flood stages.
- Overlay verified NOAA forecasts where a USGS-to-NOAA gauge mapping exists.
- Read active official NWS flood watches, warnings, and advisories.
- Save gauges and personal heads-up levels in the browser; these are not uploaded.
- Inspect provider and ingestion health at `/admin/health` (authentication is still a placeholder).

## Quick start

### Prerequisites

- [Bun](https://bun.sh/) for the TypeScript application
- Git

### Run with sample data

```sh
git clone <this-repository-url>
cd flood_track
bun install
bun run dev
```

Open the local URL printed by Vite, normally `http://localhost:3000`. No `.env` file is needed: when `FLOODTRACK_DATA_MODE` is unset, the app selects the deterministic mock repository.

To exercise the application:

1. Search the home page by station name, river, county, or USGS site number.
2. Select a gauge to view its latest reading, observation chart, thresholds, impacts, and forecast availability.
3. Switch between gauge height and streamflow, or between the 24-hour and 7-day windows.
4. Choose **Save this gauge** to add it to **My places** and optionally enter a personal threshold.
5. Open **Alerts** for the complete official-alert text and source links.

Mock readings are generated with a seeded PRNG. Keep mock data deterministic; using `Math.random()` can cause server/client hydration differences and failures in worker environments.

## Common commands

| Command              | Purpose                             |
| -------------------- | ----------------------------------- |
| `bun run dev`        | Start the Vite development server   |
| `bun run build`      | Create a production build           |
| `bun run preview`    | Serve the production build locally  |
| `bun run test`       | Run the Vitest suite once           |
| `bun run test:watch` | Run tests in watch mode             |
| `bun run lint`       | Run ESLint                          |
| `bun run format`     | Format the repository with Prettier |

Before submitting a change, run:

```sh
bun run test
bun run lint
bun run build
```

## Application routes

| Route           | Purpose                                                                        |
| --------------- | ------------------------------------------------------------------------------ |
| `/`             | Station search, status filters, map, latest readings, and active-alert summary |
| `/stations/:id` | Reading details, history, thresholds, impacts, and NOAA forecast               |
| `/alerts`       | Active flood-related NWS alerts                                                |
| `/my-places`    | Browser-local saved gauges and personal heads-up levels                        |
| `/about`        | Data sources, terminology, and project context                                 |
| `/admin/health` | Ingestion status and recent runs; add an auth gate before public deployment    |

## Architecture

FloodTrack separates the serving path from the ingestion path. UI components never choose a database or call provider feeds directly.

```text
Serving path

Browser
  -> TanStack Router loaders + React Query
  -> TanStack Start server functions or /api routes
  -> DataRepository interface
       |-> mockRepository -> deterministic local data
       `-> sqlRepository  -> Azure Functions HTTP API -> Azure SQL

Ingestion path

USGS / NOAA / NWS
  -> provider adapters
  -> Azure Functions timer triggers
  -> Azure Blob raw-response archive
  -> normalization + validation + idempotent upsert
  -> Azure SQL serving tables
```

### Repository boundary

[`DataRepository`](src/lib/repository/types.ts) is the serving-layer contract for stations, observations, forecasts, alerts, and health data. [`getRepository()`](src/lib/repository/index.ts) is the only mode switch:

- `mockRepository` generates deterministic development data.
- `sqlRepository` calls the companion Python API using `FLOODTRACK_API_BASE_URL`.

Page loaders, server functions, and TypeScript `/api` routes all read through this interface. When adding another storage backend, implement `DataRepository` and select it in the repository module rather than branching inside a component.

### Data fetching and rendering

TanStack Router file routes define pages and HTTP endpoints. Page loaders prefetch React Query entries on the server, and the same cached queries hydrate the React UI. Station and alert queries refresh every five minutes; pipeline health refreshes every minute.

Provider access is intentionally outside this rendering path. The TypeScript adapters in `src/lib/providers` document the provider contract, while production ingestion runs from `azure-functions/`.

### Domain and database model

Shared TypeScript domain types live in [`src/lib/domain/types.ts`](src/lib/domain/types.ts). Their persisted equivalents live in [`azure-functions/sql/schema.sql`](azure-functions/sql/schema.sql). Change these together so the web contract and serving schema do not drift.

The main persisted entities are:

- stations and observations;
- NOAA forecasts and verified station links;
- flood thresholds and impact statements;
- active NWS alerts;
- local impact sites; and
- ingestion run records used for health reporting.

### Ingestion pipeline

The Python Azure Functions application uses timer triggers to poll:

- USGS every 15 minutes;
- NOAA every 30 minutes;
- NWS every 10 minutes; and
- retention cleanup hourly at five minutes past the hour.

Every provider response is saved to Azure Blob Storage before normalization. Normalized records are written to Azure SQL with replay-safe, idempotent upserts. This keeps source acquisition, transformation, and serving concerns independently testable.

## Project structure

```text
src/
  components/             Reusable UI and visualization components
  lib/
    domain/types.ts       Shared serving-domain contracts
    repository/           DataRepository and mock/SQL implementations
    mock/                 Seeded sample stations and data generators
    providers/            TypeScript provider adapter contracts
    api.functions.ts      Validated TanStack Start server functions
    queries.ts            React Query configuration and refresh intervals
  routes/                 File-based pages and public TypeScript API routes

azure-functions/
  adapters/               USGS, NOAA, and NWS clients
  transform/              Provider payload normalization
  storage/                Blob archive and Azure SQL reads/upserts
  sql/                    Schema, seed data, and migrations
  infra/                  Azure Bicep and storage lifecycle configuration
  tests/                  Python normalization tests and fixtures
  function_app.py         Timer-trigger ingestion and HTTP API entry point
```

## HTTP API

The TanStack application exposes versioned JSON endpoints. Successful responses use this envelope:

```json
{
  "version": "v1",
  "data": {}
}
```

| Method and path                                                 | Description                                                                |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `GET /api/health`                                               | Basic application status and selected data mode                            |
| `GET /api/stations?query=blanco`                                | List or search stations                                                    |
| `GET /api/stations/:id`                                         | Get one station summary                                                    |
| `GET /api/stations/:id/observations?parameter=00065&window=24h` | Get observations; parameter is `00065` or `00060`, window is `24h` or `7d` |
| `GET /api/stations/:id/forecast?parameter=00065`                | Get the verified NOAA forecast or an unavailable reason                    |
| `GET /api/alerts?area=TX`                                       | Get flood-related alerts for a two-letter area                             |

Example:

```sh
curl 'http://localhost:3000/api/stations/usgs-08167500/observations?parameter=00065&window=24h'
```

## Use live Azure data

The web app does not ingest provider data itself. Start or deploy the companion service in `azure-functions/`, then point the server-side repository at its origin:

```sh
FLOODTRACK_DATA_MODE=sql
FLOODTRACK_API_BASE_URL=http://localhost:7071
```

`FLOODTRACK_API_BASE_URL` is the Function App origin, without a trailing `/api`; the repository adds endpoint paths such as `/api/stations`.

For local development, these values can be placed in `.env.local` at the repository root. Restart the web development server after changing them. Both variables are server-side configuration and should also be set in the environment that hosts the production TanStack application.

### Run the ingestion/API service locally

Additional prerequisites are Python, Azure Functions Core Tools, an Azure Storage-compatible connection, Azure SQL with an ODBC driver, and access credentials for the configured services.

```sh
cd azure-functions
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp local.settings.example.json local.settings.json
```

Fill in `local.settings.json`, apply `sql/schema.sql` and `sql/seed.sql` to the target database, and then start the Function host:

```sh
func start
```

The Functions service uses the following settings:

| Variable                                | Used for                                        |
| --------------------------------------- | ----------------------------------------------- |
| `AzureWebJobsStorage`                   | Azure Functions host storage                    |
| `AZURE_STORAGE_CONNECTION_STRING`       | Raw provider-response archive in Blob Storage   |
| `AZURE_SQL_CONNECTION_STRING`           | Serving reads and normalized upserts            |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | Function telemetry                              |
| `USGS_API_KEY`                          | USGS Water Data requests                        |
| `NWS_USER_AGENT`                        | NWS-required application/contact identification |

Do not commit `local.settings.json`, `.env.local`, connection strings, passwords, or API keys. See [`azure-functions/README.md`](azure-functions/README.md) for infrastructure deployment, database migration, and cost-control notes.

Run the ingestion tests and linter from `azure-functions/`:

```sh
pytest
ruff check .
```

## Development rules

- UI and `/api` code must access serving data only through `DataRepository`.
- Keep provider ingestion in adapters, separate from the serving path.
- Update `src/lib/domain/types.ts` and `azure-functions/sql/schema.sql` together when the data model changes.
- Generate mock data with a seeded PRNG; never use `Math.random()`.
- Only expose a NOAA forecast after the USGS-to-NOAA station link has been manually verified.
- Preserve agency timestamps, source links, units, quality codes, and ingestion timestamps so users can judge provenance and freshness.

## Technology

- TanStack Start, Router, and React Query
- React 19 and TypeScript
- Vite and Bun
- Tailwind CSS and Radix UI primitives
- Leaflet and Recharts
- Vitest and Testing Library
- Python Azure Functions
- Azure Blob Storage and Azure SQL
