import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  projectById,
  projects,
  projectSummaries,
} from "data/projects";
import { chats } from "data/chats";
import { artifactSummaries } from "data/artifacts";
import { daysAgo, hoursAgo } from "lib/time";
import { userById } from "data/users";

const api = (p: string): string => `${apiBase}${p}`;

export const projectsHandlers = [
  http.get(api("/projects"), () =>
    HttpResponse.json({ projects: projectSummaries }),
  ),
  http.get(api("/projects/:id"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json(p) : new HttpResponse(null, { status: 404 });
  }),
  http.patch(api("/projects/:id"), async ({ params, request }) => {
    const p = projectById(String(params.id));
    if (!p) return new HttpResponse(null, { status: 404 });
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...p, ...patch });
  }),
  http.post(api("/projects"), async ({ request }) => {
    const body = (await request.json()) as { name: string };
    return HttpResponse.json({
      id: `p-${Math.random().toString(36).slice(2, 7)}`,
      name: body.name,
      color: "sec",
      desc: "",
      updatedAt: new Date().toISOString(),
      updatedLabel: "just now",
    });
  }),
  http.delete(api("/projects/:id"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/projects/:id/chats"), ({ params }) => {
    const chatsList = chats.filter((c) => c.projectId === String(params.id));
    return HttpResponse.json({ chats: chatsList });
  }),
  http.get(api("/projects/:id/artifacts"), () =>
    HttpResponse.json({ artifacts: artifactSummaries.slice(0, 6) }),
  ),
  http.get(api("/projects/:id/activity"), ({ params }) => {
    const p = projectById(String(params.id));
    if (!p) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      items: [
        { at: hoursAgo(1), actor: userById("u1"), text: "Added DGM summary artifact" },
        { at: hoursAgo(5), actor: userById("u7"), text: "Uploaded division_master.xlsx" },
        { at: daysAgo(1), actor: userById("u2"), text: "Synced vendor folder from SharePoint" },
        { at: daysAgo(2), actor: userById("u3"), text: "Updated project instructions" },
      ],
    });
  }),
  http.post(api("/projects/:id/files"), async () =>
    HttpResponse.json({ id: `f-${Date.now().toString(36)}`, status: "processing" }),
  ),
  http.delete(api("/projects/:projectId/files/:fileId"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.get(api("/projects/:id/members"), ({ params }) => {
    const p = projectById(String(params.id));
    if (!p) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({
      members: p.members.map((u) => ({
        user: u,
        role: u.id === p.members[0]?.id ? "owner" : "editor",
      })),
    });
  }),
  http.post(api("/projects/:id/members"), async ({ request }) =>
    HttpResponse.json({ added: await request.json() }),
  ),
  http.patch(api("/projects/:projectId/members/:userId"), async ({ request }) =>
    HttpResponse.json(await request.json()),
  ),
  http.delete(api("/projects/:projectId/members/:userId"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/projects/:id/star"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/projects/:id/unstar"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
];

void projects;
