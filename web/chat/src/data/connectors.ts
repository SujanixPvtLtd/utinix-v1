export type ConnectorCategory = "data" | "documents" | "communication" | "work-tracking" | "custom-mcp";
export type ConnectorStatus = "connected" | "expired" | "available";
export type ToolPolicy = "always" | "ask" | "blocked" | "blockedByAdmin";
export interface MockConnector {
  id: string;
  name: string;
  short: string;
  category: ConnectorCategory;
  status: ConnectorStatus;
  tone: string;
  desc: string;
  custom?: boolean;
  tools: Array<{ tool: string; desc?: string; policy: ToolPolicy }>;
}

export const mockConnectors: MockConnector[] = [
  { id: "cx_sap", name: "SAP IS-U", short: "SAP", category: "data", status: "connected", tone: "#345", desc: "Billing & master data.", tools: [] },
  { id: "cx_sharepoint", name: "SharePoint", short: "SP", category: "documents", status: "connected", tone: "#007BB8", desc: "Policy library.", tools: [] },
  { id: "cx_teams", name: "Microsoft Teams", short: "MT", category: "communication", status: "connected", tone: "#4B53BC", desc: "Chat & meeting posts.", tools: [] },
  { id: "cx_jira", name: "Jira", short: "JI", category: "work-tracking", status: "expired", tone: "#0052CC", desc: "Workflow tickets.", tools: [] },
  { id: "cx_scada", name: "SCADA (read-only)", short: "SC", category: "data", status: "available", tone: "#777", desc: "Read-only snapshots.", tools: [] },
  { id: "cx_custom_billing", name: "Custom: billing-mcp", short: "C", category: "custom-mcp", status: "connected", tone: "#9E3B3B", desc: "Internal MCP server.", custom: true, tools: [] },
];

export const connectors = mockConnectors;
export const connectorById = (id: string): MockConnector | undefined =>
  mockConnectors.find((c) => c.id === id);
