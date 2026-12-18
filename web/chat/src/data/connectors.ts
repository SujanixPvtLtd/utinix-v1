export type ConnectorCategory = "data" | "documents" | "communication" | "work-tracking" | "custom-mcp";
export type ConnectorStatus = "connected" | "expired" | "available";
export type ToolPolicy = "always" | "ask" | "blocked" | "blockedByAdmin";
export type ConnectorTone = "pri" | "sec" | "ok" | "mut";

export interface MockConnectorTool {
  tool: string;
  desc: string;
  policy: ToolPolicy;
}

export interface MockConnector {
  id: string;
  name: string;
  short: string;
  category: ConnectorCategory;
  status: ConnectorStatus;
  tone: ConnectorTone;
  desc: string;
  custom?: boolean;
  tools: MockConnectorTool[];
}

const tool = (t: string, desc: string, policy: ToolPolicy): MockConnectorTool => ({ tool: t, desc, policy });

export const mockConnectors: MockConnector[] = [
  { id: "db", name: "Billing DB", short: "DB", category: "data", status: "connected", tone: "mut", desc: "PostgreSQL billing warehouse (read-only replica).", tools: [tool("query", "Run read-only SQL", "always"), tool("describe_schema", "List tables and columns", "always"), tool("export_csv", "Export a result set", "ask")] },
  { id: "sp", name: "SharePoint", short: "SP", category: "documents", status: "connected", tone: "mut", desc: "Search and read documents you can already access.", tools: [tool("search", "Search sites and libraries", "always"), tool("read_file", "Read a document", "always"), tool("upload_file", "Save a file to a library", "ask")] },
  { id: "sap", name: "SAP IS-U", short: "SAP", category: "data", status: "expired", tone: "mut", desc: "Consumer master, billing documents and payments.", tools: [tool("get_consumer", "Look up a consumer", "always"), tool("get_bill", "Fetch a billing document", "always"), tool("post_adjustment", "Post a bill adjustment", "blockedByAdmin")] },
  { id: "ocr", name: "OCR meter-read service", short: "OCR", category: "custom-mcp", status: "connected", tone: "mut", desc: "Read confidence, images and corrections by account. Added by IT.", custom: true, tools: [tool("get_confidence_stats", "Accuracy statistics by period", "always"), tool("get_image", "Fetch a meter photo", "ask")] },
  { id: "mail", name: "Exchange mail", short: "EX", category: "communication", status: "available", tone: "mut", desc: "Find and summarise threads, draft replies.", tools: [tool("search_mail", "Search your mailbox", "always"), tool("create_draft", "Create a draft", "ask"), tool("send_mail", "Send an email", "blockedByAdmin")] },
  { id: "cal", name: "Exchange calendar", short: "CAL", category: "communication", status: "available", tone: "mut", desc: "Find free time and meetings.", tools: [tool("list_events", "List events", "always"), tool("create_event", "Create an event", "ask")] },
  { id: "teams", name: "Microsoft Teams", short: "TM", category: "communication", status: "connected", tone: "mut", desc: "Read channels you belong to and post summaries.", tools: [tool("search_messages", "Search messages", "always"), tool("post_message", "Post to a channel", "ask")] },
  { id: "jira", name: "Jira", short: "JR", category: "work-tracking", status: "available", tone: "mut", desc: "IT change requests and incidents.", tools: [tool("search_issues", "Search issues", "always"), tool("create_issue", "Create an issue", "ask")] },
  { id: "snow", name: "ServiceNow", short: "SN", category: "work-tracking", status: "available", tone: "mut", desc: "Helpdesk tickets and knowledge base.", tools: [tool("search_kb", "Search knowledge base", "always")] },
  { id: "oracle", name: "Oracle EBS Finance", short: "ORA", category: "data", status: "available", tone: "mut", desc: "General ledger and receivables (read-only).", tools: [tool("query_gl", "Query ledger balances", "always")] },
  { id: "gis", name: "GIS (feeder network)", short: "GIS", category: "data", status: "available", tone: "mut", desc: "Feeder, DT and consumer-to-network mapping.", tools: [tool("find_feeder", "Find feeder for a consumer", "always")] },
  { id: "pbi", name: "Power BI", short: "BI", category: "data", status: "available", tone: "mut", desc: "Read published datasets and reports.", tools: [tool("query_dataset", "Query a dataset", "always")] },
];

export const connectors = mockConnectors;

export const connectorById = (id: string): MockConnector | undefined =>
  mockConnectors.find((c) => c.id === id);

export const setConnectorStatus = (id: string, status: ConnectorStatus): MockConnector | undefined => {
  const c = connectorById(id);
  if (c !== undefined) c.status = status;
  return c;
};

export const setToolPolicy = (id: string, toolName: string, policy: ToolPolicy): MockConnector | undefined => {
  const c = connectorById(id);
  const t = c?.tools.find((x) => x.tool === toolName);
  if (t !== undefined && t.policy !== "blockedByAdmin") t.policy = policy;
  return c;
};

export const addCustomConnector = (name: string, mcpUrl: string): MockConnector => {
  const c: MockConnector = {
    id: `x${Date.now().toString(36)}`,
    name,
    short: name
      .split(/\s+/)
      .map((w) => w.charAt(0))
      .join("")
      .slice(0, 3)
      .toUpperCase(),
    category: "custom-mcp",
    status: "connected",
    tone: "mut",
    desc: `Custom MCP server at ${mcpUrl}`,
    custom: true,
    tools: [tool("list_tools", "Discovered automatically", "ask")],
  };
  mockConnectors.push(c);
  return c;
};

export const listConnectors = (category: string | null): MockConnector[] =>
  mockConnectors.filter((c) => category === null || category === "" || c.category === category);
