# FloodTrack — Azure Functions (ingestion + API)

Python scaffold for the production ingestion pipeline.

```
USGS / NOAA / NWS -> timer pollers -> Blob raw JSON -> normalize + dedupe -> Azure SQL -> HTTP API -> web app
```

## Where to plug in services

| Service | Setting | Used in |
|---|---|---|
| Azure Blob Storage (raw lake) | `AZURE_STORAGE_CONNECTION_STRING` | `storage/blob_raw.py` |
| Azure SQL (serving store) | `AZURE_SQL_CONNECTION_STRING` | `storage/sql_upsert.py`, schema in `sql/schema.sql` |
| Application Insights | `APPLICATIONINSIGHTS_CONNECTION_STRING` | `host.json` sampling |
| USGS API key | `USGS_API_KEY` | `adapters/usgs.py` |
| NWS User-Agent | `NWS_USER_AGENT` | `adapters/nws.py` |

Copy `local.settings.example.json` to `local.settings.json` and fill in the values.

## Connecting the web app
In the web app, set `FLOODTRACK_DATA_MODE=sql` and implement `src/lib/repository/sqlRepository.ts`
(recommended: call this Functions HTTP API via `FLOODTRACK_API_BASE_URL`).

## Budget checklist (≤ $30 target)
- Separate `floodtrack` resource group; Consumption plan; SQL free offer with auto-pause.
- Budget alerts at $5 / $10 / $20 / $25 (alerts are not caps).
- Capped telemetry sampling; Blob lifecycle retention on `raw/`.

## Run tests
```
pip install -r requirements.txt && pytest && ruff check .
```
