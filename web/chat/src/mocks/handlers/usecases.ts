import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { useCaseConversations } from "data/useCases/conversations";
import { useCaseDocs } from "data/useCases/documents";
import { filterUseCases, useCases } from "data/useCases";
import { useCaseSources } from "data/useCases/sources";

// Mock-only: the use-case library (GET /usecases), its canned conversations (served through the
// normal GET /chats/{id}), the documents they produce and the sources they cite.
const api = (p: string): string => `${apiBase}${p}`;
const stamp = <T extends { createdAt: string }>(messages: T[]): T[] => {
  const base = Date.now() - messages.length * 90_000;
  return messages.map((m, i) => ({ ...m, createdAt: new Date(base + i * 60_000).toISOString() }));
};

export const useCaseHandlers = [
  http.get(api("/usecases"), ({ request }) => {
    const url = new URL(request.url);
    return HttpResponse.json(
      filterUseCases(url.searchParams.get("q") ?? "", url.searchParams.get("kind") ?? "", url.searchParams.get("dept") ?? ""),
    );
  }),
  http.get(api("/chats/:id"), ({ params }) => {
    const id = String(params.id);
    const messages = useCaseConversations[id];
    const meta = useCases.find((c) => c.id === id);
    if (!messages || !meta) return undefined;
    const citations: Record<number, string> = {};
    messages.forEach((m) => {
      Object.assign(citations, m.citations);
    });
    return HttpResponse.json({
      id,
      title: meta.title,
      when: "older",
      updatedAt: new Date().toISOString(),
      assistantId: meta.assistantId,
      messages: stamp(messages),
      citations,
    });
  }),
  http.get(api("/artifacts/:id"), ({ params }) => {
    const doc = useCaseDocs.find((d) => d.id === String(params.id));
    if (!doc) return undefined;
    return HttpResponse.json({
      id: doc.id,
      type: "Document",
      title: doc.title,
      chatId: doc.chatId,
      versions: 1,
      visibility: "Only me",
      updatedAt: new Date().toISOString(),
      code: doc.code,
    });
  }),
  http.get(api("/sources/:id"), ({ params }) => {
    const s = useCaseSources.find((x) => x.id === String(params.id));
    return s ? HttpResponse.json(s) : undefined;
  }),
];
