// Which console pages run on a real backend today (web/AGENTS.md "Hidden, not mocked", #54).
// With mocks off, every other page is hidden from the menu and its route answers "not found"
// until its layer builds the endpoints in contracts/openapi/admin.yaml. Server-side capability
// flags replace this list when Keystone serves them.

/** Mock Service Worker answers the admin API (development, or a build made for a demo). */
export const mocksOn: boolean = __API_MOCKS__;

/** Routes backed by real /admin/v1 endpoints. */
const liveRoutes: readonly string[] = [
  "/knowledge/ingestions",
  "/knowledge/quarantine",
  // AI gateway (Conduit): read routes only, through src/api/live/gateway.ts.
  "/gateway/overview",
  "/gateway/routing",
  "/gateway/budgets",
  "/gateway/keys",
  "/gateway/requests",
  "/gateway/policies",
];

export const isLive = (path: string): boolean => mocksOn || liveRoutes.includes(path);

/** Change endpoints (PATCH, POST) the backend serves. With mocks off, controls bound to any other
 *  endpoint show their value read-only and action buttons are hidden ("Hidden, not mocked"). Gateway
 *  changes wait for the four-eyes ChangeRequest flow (I-9) and the ActionRequest flow (I-8). */
const liveWrites: readonly string[] = [];

export const canWrite = (ep: { id: string }): boolean => mocksOn || liveWrites.includes(ep.id);

/** Where "/" goes when the overview is hidden. */
export const firstLiveRoute = liveRoutes[0] ?? "/";
