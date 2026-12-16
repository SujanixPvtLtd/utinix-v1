import { me } from "./users";
import type { Me, Workspace } from "services/api/types";

export const mockWorkspaces: Workspace[] = [
  { id: "ws-1", name: "Primary" },
  { id: "ws-2", name: "Secondary" },
];

export const mockMe: Me = {
  user: me,
  workspaces: mockWorkspaces,
  defaults: { modelId: "u-think-1", styleId: "default" },
  usage: { messages: { used: 12, limit: 50 } },
  flags: {},
};

export interface MockCapabilities {
  canChat: boolean;
  canUseConnectors: boolean;
  canUseAgents: boolean;
  canUseResearch: boolean;
  canPublishArtifacts: boolean;
  canApproveActions: boolean;
  canManageProjects: boolean;
  canInviteMembers: boolean;
}

export const mockCapabilities: MockCapabilities = {
  canChat: true,
  canUseConnectors: true,
  canUseAgents: true,
  canUseResearch: true,
  canPublishArtifacts: true,
  canApproveActions: true,
  canManageProjects: true,
  canInviteMembers: true,
};
