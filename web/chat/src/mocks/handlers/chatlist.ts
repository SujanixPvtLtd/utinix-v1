import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { chatStore } from "data/chats";
import type { ChatPatch, ChatSummary } from "services/api/types";

// Chat-list endpoints (list, rename/star/move, archive, restore, delete, bulk delete, share,
// export). Registered through `meHandlers` so they win over the conversation handlers for the
// same paths. The conversation handlers keep `GET /chats/:id`, `POST /chats` and the stream.

const api = (p: string): string => `${apiBase}${p}`;

const find = (id: string): { list: ChatSummary[]; index: number } | null => {
  for (const list of [chatStore.active, chatStore.archived]) {
    const index = list.findIndex((c) => c.id === id);
    if (index >= 0) return { list, index };
  }
  return null;
};

const removeById = (id: string): ChatSummary | null => {
  const hit = find(id);
  if (!hit) return null;
  return hit.list.splice(hit.index, 1)[0] ?? null;
};

const byRecent = (a: ChatSummary, b: ChatSummary): number =>
  new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();

export const chatListHandlers = [
  http.get(api("/chats"), ({ request }) => {
    const url = new URL(request.url);
    const tab = url.searchParams.get("tab") ?? (url.searchParams.get("group") === "archived" ? "archived" : "active");
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const starred = url.searchParams.get("starred") === "true";
    const project = url.searchParams.get("project");
    const source = tab === "archived" ? chatStore.archived : chatStore.active;
    const items = source
      .filter((c) => !starred || c.starred === true)
      .filter((c) => project !== "in" || (c.projectId ?? null) !== null)
      .filter((c) => project !== "out" || (c.projectId ?? null) === null)
      .filter((c) => q === "" || `${c.title} ${c.previewText ?? ""}`.toLowerCase().includes(q))
      .sort(tab === "archived" ? byRecent : () => 0);
    return HttpResponse.json({ items });
  }),
  http.patch(api("/chats/:id"), async ({ params, request }) => {
    const hit = find(String(params.id));
    if (!hit) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as ChatPatch & { keepActive?: boolean };
    const cur = hit.list[hit.index];
    if (!cur) return new HttpResponse(null, { status: 404 });
    if (patch.title !== undefined) cur.title = patch.title;
    if (patch.starred !== undefined) cur.starred = patch.starred;
    if (patch.projectId !== undefined) cur.projectId = patch.projectId;
    if (patch.keepActive === true) {
      cur.idleDays = 0;
      cur.updatedAt = new Date().toISOString();
      cur.when = "today";
    }
    return HttpResponse.json(cur);
  }),
  http.post(api("/chats/:id\\:archive"), ({ params }) => {
    const chat = removeById(String(params.id));
    if (!chat) return new HttpResponse(null, { status: 404 });
    const at = new Date().toISOString();
    chat.archived = { at, autoAt: at, auto: false };
    chatStore.archived.unshift(chat);
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/chats/:id\\:restore"), ({ params }) => {
    const chat = removeById(String(params.id));
    if (!chat) return new HttpResponse(null, { status: 404 });
    delete chat.archived;
    chat.idleDays = 0;
    chat.updatedAt = new Date().toISOString();
    chat.when = "today";
    chatStore.active.unshift(chat);
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/chats\\:bulkDelete"), async ({ request }) => {
    const body = (await request.json()) as { ids?: string[] };
    (body.ids ?? []).forEach((id) => removeById(id));
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/chats\\:bulkArchive"), async ({ request }) => {
    const body = (await request.json()) as { ids?: string[] };
    (body.ids ?? []).forEach((id) => {
      const chat = removeById(id);
      if (!chat) return;
      const at = new Date().toISOString();
      chat.archived = { at, autoAt: at, auto: false };
      chatStore.archived.unshift(chat);
    });
    return HttpResponse.json({ ok: true });
  }),
  http.delete(api("/chats/:id"), ({ params }) => {
    removeById(String(params.id));
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/chats/:id\\:share"), ({ params }) =>
    HttpResponse.json({ url: `https://utinix.example/s/${String(params.id)}-aBc123` }),
  ),
  http.get(api("/chats/:id\\:export"), ({ params }) => {
    const chat = find(String(params.id));
    const title = chat ? (chat.list[chat.index]?.title ?? "Chat") : "Chat";
    return new HttpResponse(`# ${title}\n\n(Exported from the Utinix AI mock API.)\n`, {
      headers: { "content-type": "text/markdown; charset=utf-8" },
    });
  }),
];
