import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { showcaseBlocks } from "data/blocks-showcase";
import { sources } from "data/sources";

const api = (p: string): string => `${apiBase}${p}`;

// Scripted SSE stream that follows the frozen events.schema.json shape (12 events).
// The frontend streams through this and exercises every renderer in order.
const encoder = new TextEncoder();

const sse = (event: string, data: unknown, id?: string): string => {
  const parts = [
    ...(id === undefined ? [] : [`id: ${id}`]),
    `event: ${event}`,
    `data: ${JSON.stringify(data)}`,
    "",
    "",
  ];
  return parts.join("\n");
};

interface ScriptStep {
  delayMs: number;
  frame: string;
}

const buildScript = (messageId: string): ScriptStep[] => {
  const steps: ScriptStep[] = [];
  let seq = 0;
  const push = (event: string, data: unknown, delayMs: number): void => {
    seq += 1;
    steps.push({ delayMs, frame: sse(event, data, `${messageId}:${String(seq)}`) });
  };

  push("message.started", { messageId, role: "assistant", createdAt: new Date().toISOString() }, 30);
  push("thinking.delta", { text: "Checking SOP for zero-consumption rule…" }, 150);
  push("tool.started", { kind: "db", label: "Billing DB", meta: "monthly_reads" }, 120);
  push("tool.result", { kind: "db", rows: 5, elapsedMs: 420 }, 420);
  push("citation", { sourceId: sources[0]!.id, snippet: sources[0]!.excerpt, docAnchor: sources[0]!.title }, 60);
  push("citation", { sourceId: sources[1]!.id, snippet: sources[1]!.excerpt, docAnchor: sources[1]!.title }, 40);

  showcaseBlocks.forEach((block, idx) => {
    push("block.appended", { index: idx, block }, 80 + Math.min(idx * 10, 160));
  });

  push("usage", { inputTokens: 1_240, outputTokens: 2_180 }, 20);
  push("message.completed", { messageId, outcome: "answered" }, 20);

  return steps;
};

const streamResponse = (steps: ScriptStep[]): Response => {
  const body = new ReadableStream<Uint8Array>({
    async start(controller): Promise<void> {
      for (const step of steps) {
        await new Promise((r) => setTimeout(r, step.delayMs));
        controller.enqueue(encoder.encode(step.frame));
      }
      controller.close();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
};

export const streamHandlers = [
  http.post(api("/chats/:id/messages"), ({ request }) => {
    // The POST immediately opens an SSE stream; `request` body is the SendMessage payload.
    const messageId = `m-${Math.random().toString(36).slice(2, 10)}`;
    void request;
    return streamResponse(buildScript(messageId));
  }),
  http.get(api("/chats/:id/stream"), ({ request }) => {
    void request;
    const messageId = `m-${Math.random().toString(36).slice(2, 10)}`;
    return streamResponse(buildScript(messageId));
  }),
  http.get(api("/runs/:id/stream"), () => {
    const messageId = `agent-${Math.random().toString(36).slice(2, 8)}`;
    const script: ScriptStep[] = [
      { delayMs: 10, frame: sse("run.started", { runId: messageId }, "1") },
      { delayMs: 300, frame: sse("step.update", { title: "Fetching yesterday's readings", state: "done" }, "2") },
      { delayMs: 300, frame: sse("step.update", { title: "Joining OCR confidence", state: "done" }, "3") },
      { delayMs: 300, frame: sse("step.update", { title: "Posting summary to Teams", state: "waiting" }, "4") },
      { delayMs: 200, frame: sse("waiting.approval", { reason: "needs user sign-off" }, "5") },
    ];
    return streamResponse(script);
  }),
  http.get(api("/ingestion/:collectionId/stream"), () => {
    const script: ScriptStep[] = [
      { delayMs: 50, frame: sse("doc.parse.started", {}, "1") },
      { delayMs: 300, frame: sse("doc.parse.progress", { pct: 20 }, "2") },
      { delayMs: 300, frame: sse("doc.parse.progress", { pct: 70 }, "3") },
      { delayMs: 300, frame: sse("doc.parse.completed", { pages: 8, status: "live" }, "4") },
    ];
    return streamResponse(script);
  }),
  // Health check so startup can confirm MSW is attached
  http.get(api("/healthz"), () => HttpResponse.json({ ok: true, mock: true })),
];
