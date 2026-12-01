# FloodTrack — Azure Functions (ingestion + API)

Python scaffold for the production ingestion pipeline.

```
USGS / NOAA / NWS -> timer pollers -> Blob raw JSON -> normalize + dedupe -> Azure SQL -> HTTP API -> web app
```

## Where to plug in services

| Service                       | Setting                                 | Used in                                             |
| ----------------------------- | --------------------------------------- | --------------------------------------------------- |
| Azure Blob Storage (raw lake) | `AZURE_STORAGE_CONNECTION_STRING`       | `storage/blob_raw.py`                               |
| Azure SQL (serving store)     | `AZURE_SQL_CONNECTION_STRING`           | `storage/sql_upsert.py`, schema in `sql/schema.sql` |
| Application Insights          | `APPLICATIONINSIGHTS_CONNECTION_STRING` | `host.json` sampling                                |
| USGS API key                  | `USGS_API_KEY`                          | `adapters/usgs.py`                                  |
| NWS User-Agent                | `NWS_USER_AGENT`                        | `adapters/nws.py`                                   |

Copy `local.settings.example.json` to `local.settings.json` and fill in the values.

## Deploying the live pipeline

1. Create a dedicated resource group, then preview `infra/main.bicep` with `az deployment group what-if`.
2. Deploy the template with secure SQL credentials and a real NWS contact in `nwsUserAgent`. The SQL database is explicitly configured for the free limit with `AutoPause`; do not change it to paid overage without reviewing the cost.
3. Apply `sql/schema.sql` and then `sql/seed.sql` to the newly created database.
4. Publish this directory to the Function App with Azure Functions Core Tools.
5. Use the template's `functionApiBaseUrl` output for the web application.

Example preview (the command prompts for secure values when they are omitted):

```sh
az deployment group what-if \
  --resource-group floodtrack \
  --template-file infra/main.bicep \
  --parameters sqlAdministratorLogin=floodtrackadmin \
  --parameters 'nwsUserAgent=FloodTrack (ops@example.com)'
```

Do not commit deployment parameter files containing passwords or API keys.

## Connecting the web app

Set both variables in the server hosting the TanStack application:

```sh
FLOODTRACK_DATA_MODE=sql
FLOODTRACK_API_BASE_URL=https://<function-app>.azurewebsites.net/api
```

The UI and public TypeScript API routes continue to use `DataRepository`; provider calls remain isolated in this Functions ingestion service.

For an existing FloodTrack database, apply `sql/migrate_001_local_impacts.sql` before publishing the updated Function App.

## Budget checklist (≤ $30 target)

- Separate `floodtrack` resource group; Consumption plan; SQL free offer with free-limit auto-pause.
- Budget alerts at $5 / $10 / $20 / $25 (alerts are not caps).
- Capped telemetry sampling; Blob lifecycle retention on `raw/`.

## Run tests

```
pip install -r requirements.txt && pytest && ruff check .
```
