// Chat feature types. Mirrors contracts/openapi/chat.yaml Block + Message schemas
// and the SSE union in contracts/sse/events.schema.json. Other services/api/types
// authored by a sibling fork can re-export from here or widen as needed.

export type BlockKind =
  | "paragraph" | "list" | "heading" | "table" | "code" | "callout" | "draft"
  | "art" | "source-chips" | "action" | "chart" | "kpis" | "file" | "check"
  | "quote" | "compare" | "timeline" | "ask" | "kv" | "trans" | "email"
  | "diff" | "math" | "details" | "run" | "notice" | "photo" | "flow"
  | "agentplan" | "followups";

export interface ParagraphBlockData { type: "paragraph"; text: string }
export interface ListBlockData { type: "list"; ordered: boolean; items: string[] }
export interface HeadingBlockData { type: "heading"; text: string; level: 2 | 3 }
export interface TableBlockData { type: "table"; head: string[]; rows: string[][]; foot?: string[] }
export interface CodeBlockData { type: "code"; lang: string; code?: string; artifactId?: string }
export interface CalloutBlockData { type: "callout"; tone: "info" | "warn" | "success"; text: string }
export interface DraftBlockData { type: "draft"; title: string; body: string }
export interface ArtBlockData { type: "art"; artifactId: string }
export interface SourceChipsBlockData { type: "source-chips"; ids: string[] }

export type ActionState = "pending" | "busy" | "done" | "cancelled";
export interface ActionBlockData {
  type: "action";
  system: string;
  title: string;
  fields: Array<[label: string, value: string]>;
  state: ActionState;
  ref?: string;
}

export interface ChartSeries { name: string; values: number[]; color?: string; dashed?: boolean }
export interface ChartItem { name: string; value: number; color?: string }
export interface ChartBlockData {
  type: "chart";
  chartType: "bar" | "line" | "donut" | "hbar";
  title: string;
  sub?: string;
  unit?: string;
  labels?: string[];
  series?: ChartSeries[];
  items?: ChartItem[];
  target?: number;
  targetLabel?: string;
}

export interface KpiItem { label: string; value: string; delta?: string; direction?: "up" | "down" }
export interface KpisBlockData { type: "kpis"; items: KpiItem[] }
export interface FileBlockData { type: "file"; name: string; fileType: string; detail: string; csv?: string }
export interface CheckItem { label: string; checked: boolean }
export interface CheckBlockData { type: "check"; items: CheckItem[] }
export interface QuoteBlockData { type: "quote"; text: string; cite: string }
export interface CompareItem { title: string; sub?: string; winner?: boolean; pros: string[]; cons: string[] }
export interface CompareBlockData { type: "compare"; items: CompareItem[] }
export interface TimelineItem { when: string; title: string; detail?: string; state: "done" | "now" | "next" }
export interface TimelineBlockData { type: "timeline"; items: TimelineItem[] }
export interface AskOption { text: string; hint?: string }
export interface AskBlockData { type: "ask"; question: string; options: AskOption[] }
export interface KvBlockData { type: "kv"; items: Array<[label: string, value: string]> }
export interface TransItem { lang: string; text: string; bcp47: string; smsParts: number }
export interface TransBlockData { type: "trans"; items: TransItem[] }
export interface EmailBlockData { type: "email"; to: string; cc?: string; subject: string; body: string }
export interface DiffBlockData { type: "diff"; before: string; after: string }
export interface MathBlockData { type: "math"; latex: string; where?: string }
export interface DetailsBlockData { type: "details"; summary: string; blocks: Block[] }
export interface RunBlockData { type: "run"; script: string; lang: string; stdout?: string }
export interface NoticeBlockData { type: "notice"; kind: "guard" | "error" | "memory" | "notfound" | "info"; text: string }
export interface PhotoBlockData { type: "photo"; url: string; caption: string }
export interface FlowNode { label: string; kind?: "decision" | "end" }
export interface FlowBlockData { type: "flow"; items: FlowNode[]; note?: string }
export type AgentStepKind = "read" | "check" | "write" | "think";
export interface AgentplanBlockData {
  type: "agentplan";
  name: string;
  trigger: string;
  level: 1 | 2 | 3 | 4;
  goal: string;
  steps: Array<[label: string, kind: AgentStepKind]>;
}
export interface FollowupsBlockData { type: "followups"; items: string[] }

export type Block =
  | ParagraphBlockData | ListBlockData | HeadingBlockData | TableBlockData
  | CodeBlockData | CalloutBlockData | DraftBlockData | ArtBlockData
  | SourceChipsBlockData | ActionBlockData | ChartBlockData | KpisBlockData
  | FileBlockData | CheckBlockData | QuoteBlockData | CompareBlockData
  | TimelineBlockData | AskBlockData | KvBlockData | TransBlockData
  | EmailBlockData | DiffBlockData | MathBlockData | DetailsBlockData
  | RunBlockData | NoticeBlockData | PhotoBlockData | FlowBlockData
  | AgentplanBlockData | FollowupsBlockData;

export interface BlockCtx {
  messageId: string;
  citationsById: Record<number, string>;
}

// Minimal Message shape used across the chat feature.
export interface FileRef { fileId: string; name: string; size: number; kind: string }
export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  createdAt: string;
  text?: string;
  files?: FileRef[];
  research?: boolean;
  assistantId?: string;
  modelId?: string;
  styleId?: string;
  blocks?: Block[];
  followups?: string[];
  feedback?: "up" | "down";
  outcome?: "answered" | "partial" | "refused" | "stopped";
  // transient UI state for streaming
  pending?: boolean;
  streamingText?: string;
  phase?: "think" | "tools" | "generate";
  thinking?: string;
  tools?: Array<{ callId: string; tool: string; label: string; status?: "ok" | "denied" | "failed" }>;
  researchProgress?: { steps: string[]; sources: number; minutes: number; done: boolean };
}
