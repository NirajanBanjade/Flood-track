import { mockRepository } from "./mockRepository";
import { sqlRepository } from "./sqlRepository";
import type { DataRepository } from "./types";

// Call only from server handlers. Switch to SQL by setting FLOODTRACK_DATA_MODE=sql.
export function getRepository(): DataRepository {
  const mode = typeof process !== "undefined" ? process.env["FLOODTRACK_DATA_MODE"] : undefined;
  return mode === "sql" ? sqlRepository : mockRepository;
}
export * from "./types";
