// Which console pages run on a real backend today (web/AGENTS.md "Hidden, not mocked", #54).
// With mocks off, every other page is hidden from the menu and its route answers "not found"
// until its layer builds the endpoints in contracts/openapi/admin.yaml. Of those, the menu shows
// the ones GET /admin/v1/me lists for the signed-in person (config/access.tsx).

/** Mock Service Worker answers the admin API (development, or a build made for a demo). */
export const mocksOn: boolean = __API_MOCKS__;

/** Routes backed by real /admin/v1 endpoints (route patterns, as in pages/routes.ts). */
export const liveRoutes: readonly string[] = [
  "/knowledge/collections",
  "/collection/:id/documents",
  "/knowledge/ingestions",
  "/knowledge/quarantine",
  "/access/groups",
  "/gateway/requests",
  "/guardrails/decisions",
  "/monitoring/audit",
  "/monitoring/health",
  "/models/catalog",
  "/gateway/routing",
];

/** Built on the real API (or mocks on). Which of these a person may open: config/access.tsx. */
export const isLive = (path: string): boolean => mocksOn || liveRoutes.includes(path);
