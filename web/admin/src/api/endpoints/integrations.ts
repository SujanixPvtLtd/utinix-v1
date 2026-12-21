// Integrations endpoints (layer: relay). Modelled on the utinix-admin mockup; owned by hand.
import { defineEndpoint } from "../endpoint";
import type { ActionResult, ListResponse } from "../types/common";
import type { LibraryToolCreate, LibraryToolUpdate, ToolLibraryView, ToolRequestDecision } from "../types/assistants";
import type {
  ApprovalDecision,
  ApprovalItem,
  AutomationView,
  CatalogView,
  ChannelUpdate,
  ChannelsSettings,
  ChannelsView,
  ConnectorAction,
  ConnectorDetail,
  ConnectorInstall,
  InstalledView,
  McpReview,
  McpServerCreate,
  McpServerDetail,
  McpServerRow,
  ProcedureRecord,
} from "../types/integrations";

export const getToolLibrary = defineEndpoint<ToolLibraryView>({
  id: "integrations.getToolLibrary",
  method: "GET",
  path: "/admin/v1/tools",
  layer: "relay",
  kind: "list",
  summary: "Operations assistants may use in each connected system, their limits, and owners' requests.",
  response: "ToolLibraryView",
  usedBy: ["/integrations/tools"],
});

export const createLibraryTool = defineEndpoint<ActionResult, LibraryToolCreate>({
  id: "integrations.createLibraryTool",
  method: "POST",
  path: "/admin/v1/tools",
  layer: "relay",
  kind: "action",
  summary: "Define a new operation on an installed connector. It starts On request with the narrowest limits.",
  response: "ActionResult",
  request: "LibraryToolCreate",
  usedBy: ["/integrations/tools"],
});

export const updateLibraryTool = defineEndpoint<ActionResult, LibraryToolUpdate, { toolId: string }>({
  id: "integrations.updateLibraryTool",
  method: "PATCH",
  path: "/admin/v1/tools/{toolId}",
  layer: "relay",
  kind: "action",
  summary: "Change a tool's status or its widest limits. Assistants using it pick this up at once; a second approval is requested.",
  response: "ActionResult",
  request: "LibraryToolUpdate",
  pathParams: ["toolId"],
  usedBy: ["/integrations/tools"],
});

export const decideToolRequest = defineEndpoint<ActionResult, ToolRequestDecision, { index: string }>({
  id: "integrations.decideToolRequest",
  method: "POST",
  path: "/admin/v1/tool-requests/{index}/decision",
  layer: "relay",
  kind: "action",
  summary: "Approve or decline an owner's request for a tool.",
  response: "ActionResult",
  request: "ToolRequestDecision",
  pathParams: ["index"],
  usedBy: ["/integrations/tools"],
});


export const listInstalled = defineEndpoint<InstalledView>({
  id: "integrations.listInstalled",
  method: "GET",
  path: "/admin/v1/integrations/connectors",
  layer: "relay",
  kind: "get",
  summary: "Installed connectors with their health, sync, identity and whether writes wait for approval.",
  response: "InstalledView",
  usedBy: ["/integrations/installed"],
});

export const getConnector = defineEndpoint<ConnectorDetail, undefined, { connectorId: string }>({
  id: "integrations.getConnector",
  method: "GET",
  path: "/admin/v1/integrations/connectors/{connectorId}",
  layer: "relay",
  kind: "get",
  summary: "One connector: any problem, how it runs, its credentials and who can use it.",
  response: "ConnectorDetail",
  pathParams: ["connectorId"],
  usedBy: ["/integrations/installed"],
});

export const connectorAction = defineEndpoint<ActionResult, ConnectorAction, { connectorId: string }>({
  id: "integrations.connectorAction",
  method: "POST",
  path: "/admin/v1/integrations/connectors/{connectorId}/actions",
  layer: "relay",
  kind: "action",
  summary: "Renew a token from the vault, test the connection, or disable or enable the connector.",
  response: "ActionResult",
  request: "ConnectorAction",
  pathParams: ["connectorId"],
  usedBy: ["/integrations/installed"],
});

export const getCatalog = defineEndpoint<CatalogView>({
  id: "integrations.getCatalog",
  method: "GET",
  path: "/admin/v1/integrations/catalog",
  layer: "relay",
  kind: "get",
  summary: "The connector catalogue by category. Filter with ?q= and ?category=.",
  response: "CatalogView",
  usedBy: ["/integrations/catalog"],
});

export const installConnector = defineEndpoint<ActionResult, ConnectorInstall>({
  id: "integrations.installConnector",
  method: "POST",
  path: "/admin/v1/integrations/connectors",
  layer: "relay",
  kind: "action",
  summary: "Add a connector from the catalogue. It starts with admins only; writes always wait for approval.",
  response: "ActionResult",
  request: "ConnectorInstall",
  usedBy: ["/integrations/catalog"],
});

export const listApprovals = defineEndpoint<ListResponse<ApprovalItem>>({
  id: "integrations.listApprovals",
  method: "GET",
  path: "/admin/v1/integrations/approvals",
  layer: "relay",
  kind: "list",
  summary: "Writes the assistants prepared that the requester could not approve themselves.",
  response: "ListResponse<ApprovalItem>",
  usedBy: ["/integrations/approvals"],
});

export const decideApproval = defineEndpoint<ActionResult, ApprovalDecision, { approvalId: string }>({
  id: "integrations.decideApproval",
  method: "POST",
  path: "/admin/v1/integrations/approvals/{approvalId}/decision",
  layer: "relay",
  kind: "action",
  summary: "Approve or reject a prepared write. The requester can never approve their own.",
  response: "ActionResult",
  request: "ApprovalDecision",
  pathParams: ["approvalId"],
  usedBy: ["/integrations/approvals"],
});

export const getChannels = defineEndpoint<ChannelsView>({
  id: "integrations.getChannels",
  method: "GET",
  path: "/admin/v1/integrations/channels",
  layer: "relay",
  kind: "get",
  summary: "Where staff can reach the assistants, and the low-bandwidth setting.",
  response: "ChannelsView",
  usedBy: ["/integrations/channels"],
});

export const updateChannelsSettings = defineEndpoint<ChannelsSettings, Partial<ChannelsSettings>>({
  id: "integrations.updateChannelsSettings",
  method: "PATCH",
  path: "/admin/v1/integrations/channels/settings",
  layer: "relay",
  kind: "update",
  summary: "Turn low-bandwidth mode for field offices on or off.",
  response: "ChannelsSettings",
  request: "Partial<ChannelsSettings>",
  usedBy: ["/integrations/channels"],
});

export const updateChannel = defineEndpoint<ActionResult, ChannelUpdate, { channelId: string }>({
  id: "integrations.updateChannel",
  method: "PATCH",
  path: "/admin/v1/integrations/channels/{channelId}",
  layer: "relay",
  kind: "update",
  summary: "Choose the assistants and languages on one channel.",
  response: "ActionResult",
  request: "ChannelUpdate",
  pathParams: ["channelId"],
  usedBy: ["/integrations/channels"],
});

export const getAutomation = defineEndpoint<AutomationView>({
  id: "integrations.getAutomation",
  method: "GET",
  path: "/admin/v1/integrations/automation",
  layer: "relay",
  kind: "get",
  summary: "Portal automation flows and where each is on the five-step ladder.",
  response: "AutomationView",
  usedBy: ["/integrations/automation"],
});

export const recordProcedure = defineEndpoint<ActionResult, ProcedureRecord>({
  id: "integrations.recordProcedure",
  method: "POST",
  path: "/admin/v1/integrations/automation",
  layer: "relay",
  kind: "action",
  summary: "Start a new written procedure for a portal with no API. It starts at step 1 of the ladder.",
  response: "ActionResult",
  request: "ProcedureRecord",
  usedBy: ["/integrations/automation"],
});

export const listMcpServers = defineEndpoint<ListResponse<McpServerRow>>({
  id: "integrations.listMcpServers",
  method: "GET",
  path: "/admin/v1/integrations/mcp-servers",
  layer: "relay",
  kind: "list",
  summary: "Custom MCP servers inside your network and the review state of their tools.",
  response: "ListResponse<McpServerRow>",
  usedBy: ["/integrations/custom"],
});

export const getMcpServer = defineEndpoint<McpServerDetail, undefined, { serverId: string }>({
  id: "integrations.getMcpServer",
  method: "GET",
  path: "/admin/v1/integrations/mcp-servers/{serverId}",
  layer: "relay",
  kind: "get",
  summary: "One MCP server and its tools with their permission.",
  response: "McpServerDetail",
  pathParams: ["serverId"],
  usedBy: ["/integrations/custom"],
});

export const registerMcpServer = defineEndpoint<ActionResult, McpServerCreate>({
  id: "integrations.registerMcpServer",
  method: "POST",
  path: "/admin/v1/integrations/mcp-servers",
  layer: "relay",
  kind: "action",
  summary: "Register an MCP server. Its tools are discovered and sent for review before anyone can use them.",
  response: "ActionResult",
  request: "McpServerCreate",
  usedBy: ["/integrations/custom"],
});

export const reviewMcpServer = defineEndpoint<ActionResult, McpReview, { serverId: string }>({
  id: "integrations.reviewMcpServer",
  method: "POST",
  path: "/admin/v1/integrations/mcp-servers/{serverId}/review",
  layer: "relay",
  kind: "action",
  summary: "Approve or reject the tools of a server waiting for review, or re-scan a reviewed one.",
  response: "ActionResult",
  request: "McpReview",
  pathParams: ["serverId"],
  usedBy: ["/integrations/custom"],
});

