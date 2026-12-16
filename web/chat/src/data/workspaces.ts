import type { Workspace } from "services/api/types";

export const workspaces: Workspace[] = [
  { id: "ws-billing", name: "Billing Operations" },
  { id: "ws-revenue", name: "Revenue & Collections" },
  { id: "ws-field", name: "Field Operations" },
  { id: "ws-it", name: "IT & Systems" },
];

export const activeWorkspaceId = "ws-billing";
