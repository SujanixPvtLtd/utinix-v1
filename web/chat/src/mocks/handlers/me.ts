import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { buildMe, settingsStore, type NotifPref } from "data/me";
import { capabilities } from "data/capabilities";
import { chatStore } from "data/chats";
import { chatListHandlers } from "./chatlist";
import type { Appearance, Memory, Profile, SavedPrompt, Style } from "services/api/types";

const api = (p: string): string => `${apiBase}${p}`;
let seq = 100;
const nextId = (prefix: string): string => {
  seq += 1;
  return `${prefix}${String(seq)}`;
};

export const meHandlers = [
  ...chatListHandlers,
  http.get(api("/me"), () => HttpResponse.json(buildMe())),
  http.get(api("/capabilities"), () => HttpResponse.json(capabilities)),
  http.get(api("/me/capabilities"), () => HttpResponse.json(capabilities)),
  http.patch(api("/me/capabilities"), async ({ request }) => {
    const patch = (await request.json()) as Record<string, boolean>;
    Object.assign(capabilities, patch);
    return HttpResponse.json(capabilities);
  }),

  // Appearance and profile
  http.get(api("/me/appearance"), () => HttpResponse.json(settingsStore.appearance)),
  http.patch(api("/me/appearance"), async ({ request }) => {
    const patch = (await request.json()) as Appearance;
    Object.assign(settingsStore.appearance, patch);
    return HttpResponse.json(settingsStore.appearance);
  }),
  http.get(api("/me/profile"), () => HttpResponse.json(settingsStore.profile)),
  http.patch(api("/me/profile"), async ({ request }) => {
    const patch = (await request.json()) as Profile;
    Object.assign(settingsStore.profile, patch);
    return HttpResponse.json(settingsStore.profile);
  }),

  // Usage
  http.get(api("/me/usage"), () => HttpResponse.json(settingsStore.usage)),
  http.post(api("/me/limits\\:request"), () => HttpResponse.json({ jobId: nextId("job_") }, { status: 202 })),

  // Memory
  http.get(api("/me/memory"), () => HttpResponse.json(settingsStore.memory)),
  http.post(api("/me/memory\\:clear"), () => {
    settingsStore.memory.length = 0;
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/me/memory"), async ({ request }) => {
    const body = (await request.json()) as { text: string };
    const item: Memory = { id: nextId("m"), text: body.text, addedAt: new Date().toISOString(), source: "manual" };
    settingsStore.memory.push(item);
    return HttpResponse.json(item, { status: 201 });
  }),
  http.patch(api("/me/memory/:id"), async ({ params, request }) => {
    const body = (await request.json()) as { text: string };
    const item = settingsStore.memory.find((m) => m.id === params.id);
    if (!item) return new HttpResponse(null, { status: 404 });
    item.text = body.text;
    return HttpResponse.json(item);
  }),
  http.delete(api("/me/memory/:id"), ({ params }) => {
    const i = settingsStore.memory.findIndex((m) => m.id === params.id);
    if (i >= 0) settingsStore.memory.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // Styles
  http.get(api("/me/styles"), () =>
    HttpResponse.json(settingsStore.styles.map((s) => ({ ...s, default: s.id === settingsStore.defaultStyleId }))),
  ),
  http.post(api("/me/styles"), async ({ request }) => {
    const body = (await request.json()) as { name: string; sample?: string };
    const item: Style = { id: nextId("s"), name: body.name, desc: "Custom style from your sample", builtin: false };
    settingsStore.styles.push(item);
    return HttpResponse.json(item, { status: 201 });
  }),
  http.post(api("/me/styles/:id\\:default"), ({ params }) => {
    settingsStore.defaultStyleId = String(params.id);
    return HttpResponse.json({ ok: true });
  }),
  http.delete(api("/me/styles/:id"), ({ params }) => {
    const i = settingsStore.styles.findIndex((s) => s.id === params.id);
    if (i >= 0) settingsStore.styles.splice(i, 1);
    if (settingsStore.defaultStyleId === params.id) settingsStore.defaultStyleId = "normal";
    return new HttpResponse(null, { status: 204 });
  }),

  // Saved prompts
  http.get(api("/me/prompts"), () => HttpResponse.json(settingsStore.prompts)),
  http.post(api("/me/prompts"), async ({ request }) => {
    const body = (await request.json()) as { name: string; body: string };
    const item: SavedPrompt = { id: nextId("sp"), name: body.name, body: body.body };
    settingsStore.prompts.push(item);
    return HttpResponse.json(item, { status: 201 });
  }),
  http.delete(api("/me/prompts/:id"), ({ params }) => {
    const i = settingsStore.prompts.findIndex((p) => p.id === params.id);
    if (i >= 0) settingsStore.prompts.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  // Notification preferences
  http.get(api("/me/notification-prefs"), () => HttpResponse.json(settingsStore.notifPrefs)),
  http.patch(api("/me/notification-prefs"), async ({ request }) => {
    const body = (await request.json()) as { event: string; channel: keyof NotifPref["channels"]; on: boolean };
    const row = settingsStore.notifPrefs.find((r) => r.event === body.event);
    if (row) row.channels[body.channel] = body.on;
    return HttpResponse.json(settingsStore.notifPrefs);
  }),

  // Privacy and data
  http.get(api("/me/privacy"), () =>
    HttpResponse.json({
      archiveDays: settingsStore.archiveDays,
      neverArchiveStarred: settingsStore.neverArchiveStarred,
      memoryOn: settingsStore.memoryOn,
      pastChats: settingsStore.pastChats,
      helpImprove: settingsStore.helpImprove,
    }),
  ),
  // Mock-only until the contract gains /me/desktop (see the parity notes).
  http.get(api("/me/desktop"), () => HttpResponse.json(settingsStore.desktop)),
  http.patch(api("/me/desktop"), async ({ request }) => {
    Object.assign(settingsStore.desktop, (await request.json()) as Partial<typeof settingsStore.desktop>);
    return HttpResponse.json(settingsStore.desktop);
  }),
  http.patch(api("/me/privacy"), async ({ request }) => {
    const body = (await request.json()) as Partial<{ memoryOn: boolean; pastChats: boolean; neverArchiveStarred: boolean; archiveDays: number; helpImprove: boolean }>;
    Object.assign(settingsStore, body);
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/me/export"), () => HttpResponse.json({ jobId: nextId("job_") }, { status: 202 })),
  http.delete(api("/chats"), () => {
    chatStore.active.length = 0;
    chatStore.archived.length = 0;
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(api("/auth/sign-out"), () => HttpResponse.json({ ok: true })),
];
