import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { mockChats, mockArchivedChats } from "data/chats";
import { sampleChatPayload } from "data/sampleChat";

export const chatHandlers = [
  http.get(`${apiBase}/chats`, ({ request }) => {
    const url = new URL(request.url);
    const group = url.searchParams.get("group");
    if (group === "archived") return HttpResponse.json({ items: mockArchivedChats });
    return HttpResponse.json({ items: mockChats });
  }),
  http.get(`${apiBase}/chats/:id`, ({ params }) => {
    const id = String(params.id);
    if (id === sampleChatPayload.id) return HttpResponse.json(sampleChatPayload);
    return HttpResponse.json({ ...sampleChatPayload, id, title: `Chat ${id}` });
  }),
  http.post(`${apiBase}/chats`, async ({ request }) => {
    const body = (await request.json()) as { prompt?: string };
    const id = `c_${Date.now().toString(36)}`;
    return HttpResponse.json({ id, title: body.prompt?.slice(0, 48) ?? "New chat" }, { status: 201 });
  }),
  http.patch(`${apiBase}/chats/:id`, () => HttpResponse.json({ ok: true })),
  http.post(`${apiBase}/chats/:id\\:archive`, () => HttpResponse.json({ ok: true })),
  http.post(`${apiBase}/chats/:id\\:restore`, () => HttpResponse.json({ ok: true })),
];
