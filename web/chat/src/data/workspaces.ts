import type { Workspace } from "services/api/types";

export const workspaces: Workspace[] = [
  { id: "ws-billing", name: "Billing Operations" },
  { id: "ws-revenue", name: "Revenue & Collections" },
  { id: "ws-field", name: "Field Operations" },
  { id: "ws-it", name: "IT & Systems" },
];

// Mutated by `POST /workspaces/:id:switch`.
export const workspaceState: { activeId: string } = { activeId: "ws-billing" };
export const activeWorkspaceId = workspaceState.activeId;
