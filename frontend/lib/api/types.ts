/** Response shapes mirrored from backend/app/schemas. Keep the two in sync when an endpoint changes. */

export interface HealthResponse {
  status: "ok";
  version: string;
  environment: string;
  tables_loaded: string[];
}
