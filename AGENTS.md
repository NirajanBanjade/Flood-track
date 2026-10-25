## Architecture rules
- UI and /api routes read data only through the `DataRepository` interface (src/lib/repository); swap mock vs SQL there, never in components — keeps the serving store pluggable.
- Provider ingestion (USGS/NOAA/NWS) lives in adapters (src/lib/providers, azure-functions/adapters), separate from serving — mirrors the PRD pipeline layers.
- Domain types in src/lib/domain/types.ts mirror azure-functions/sql/schema.sql; change both together.
- Mock data must be deterministic (seeded PRNG), never Math.random — avoids SSR hydration mismatch and Worker global-scope errors.
