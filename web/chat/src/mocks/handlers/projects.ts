import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  mockProjects,
  projectById,
  type MockProject,
  type ProjectRole,
} from "data/projects";
import { filterArtifacts, toArtifactListItem } from "data/artifacts";
import { userById, users } from "data/users";
import { nowIso } from "lib/time";
import type {
  Project,
  ProjectColor,
  ProjectFile,
  ProjectMember,
} from "services/api/types";

const api = (p: string): string => `${apiBase}${p}`;
const notFound = (): Response => new HttpResponse(null, { status: 404 });

const toDetail = (p: MockProject): Project => ({
  id: p.id,
  name: p.name,
  color: p.color,
  ...(p.desc !== undefined && { desc: p.desc }),
  updatedAt: p.updatedAt,
  members: p.members ?? [],
  ...(p.starred !== undefined && { starred: p.starred }),
  chats: p.chatList.length,
  filesCount: p.files.length,
  instr: p.instr ?? "",
  capacity: p.capacity ?? { usedPct: 0 },
  defaults: p.defaults ?? {},
  allowMemberPublish: p.allowMemberPublish ?? true,
  files: p.files,
});

const toMembers = (p: MockProject): ProjectMember[] =>
  (p.members ?? []).map((user) => ({ user, role: p.roles[user.id] ?? "chatter" }));

const kindOfFile = (name: string): ProjectFile["type"] =>
  /\.xlsx?$/i.test(name) ? "XLS"
    : /\.csv$/i.test(name) ? "CSV"
      : /\.docx?$/i.test(name) ? "DOC"
        : /\.sql$/i.test(name) ? "SQL"
          : /\.(png|jpe?g)$/i.test(name) ? "IMG"
            : /\.txt$/i.test(name) ? "TXT"
              : "PDF";

const bump = (p: MockProject): void => {
  p.updatedAt = nowIso();
};

export const projectsHandlers = [
  // GET /projects (list root) is served by resources.ts via filterProjects().
  http.get(api("/projects/:id"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json(toDetail(p)) : notFound();
  }),
  http.patch(api("/projects/:id"), async ({ params, request }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    const patch = (await request.json()) as {
      name?: string;
      desc?: string;
      instr?: string;
      starred?: boolean;
      defaultModelId?: string;
      allowPublish?: boolean;
    };
    if (patch.name !== undefined && patch.name.trim() !== "") p.name = patch.name.trim();
    if (patch.desc !== undefined) p.desc = patch.desc;
    if (patch.instr !== undefined) p.instr = patch.instr;
    if (patch.starred !== undefined) p.starred = patch.starred;
    if (patch.defaultModelId !== undefined) p.defaults = { ...p.defaults, modelId: patch.defaultModelId };
    if (patch.allowPublish !== undefined) p.allowMemberPublish = patch.allowPublish;
    bump(p);
    return HttpResponse.json(toDetail(p));
  }),
  http.post(api("/projects"), async ({ request }) => {
    const body = (await request.json()) as { name: string; desc?: string; visibility?: string };
    const colors: ProjectColor[] = ["pri", "sec", "ok", "warn"];
    const me = userById("u1");
    const p: MockProject = {
      id: `p_${Math.random().toString(36).slice(2, 8)}`,
      name: body.name.trim(),
      color: colors[mockProjects.length % colors.length] ?? "pri",
      desc: body.desc?.trim() === "" || body.desc === undefined ? "No description yet." : body.desc.trim(),
      instr: "",
      updatedAt: nowIso(),
      starred: false,
      scope: "mine",
      members: me ? [me] : [],
      roles: { u1: "owner" },
      owner: me?.name ?? "You",
      files: [],
      activity: [],
      chatList: [],
      chats: 0,
      filesCount: 0,
      capacity: { usedPct: 0 },
      defaults: { modelId: "reason" },
      allowMemberPublish: true,
    };
    mockProjects.unshift(p);
    return HttpResponse.json(toDetail(p), { status: 201 });
  }),
  http.delete(api("/projects/:id"), ({ params }) => {
    const i = mockProjects.findIndex((p) => p.id === params.id);
    if (i < 0) return notFound();
    mockProjects.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/projects/:id/archive"), ({ params }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    p.scope = "archived";
    return new HttpResponse(null, { status: 204 });
  }),
  http.post(api("/projects/:id/unarchive"), ({ params }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    p.scope = "mine";
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(api("/projects/:id/chats"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json({ items: p.chatList }) : notFound();
  }),
  http.get(api("/projects/:id/artifacts"), ({ params }) => {
    const items = filterArtifacts(null, null, null)
      .filter((a) => a.projectId === params.id)
      .map(toArtifactListItem);
    return HttpResponse.json({ items });
  }),
  http.get(api("/projects/:id/activity"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json({ items: p.activity }) : notFound();
  }),
  http.get(api("/projects/:id/files"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json({ items: p.files }) : notFound();
  }),
  // Add content: `{ files: [{name,size}] }`, `{ text: {title, content} }` or `{ sharepoint: string }`.
  http.post(api("/projects/:id/files"), async ({ params, request }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    const body = (await request.json()) as {
      files?: Array<{ name: string; sizeKb: number }>;
      text?: { title: string; content: string };
      sharepoint?: string;
    };
    const added: ProjectFile[] = [];
    const stamp = (): string => `f_${Date.now().toString(36)}${String(added.length)}`;
    body.files?.forEach((f) =>
      added.push({ id: stamp(), name: f.name, type: kindOfFile(f.name), size: `${String(Math.max(1, f.sizeKb))} KB`, addedBy: "Priya Sen", addedAt: "Just now" }),
    );
    if (body.text) {
      added.push({
        id: stamp(),
        name: `${body.text.title.trim() === "" ? "Untitled text" : body.text.title.trim()}.txt`,
        type: "TXT",
        size: `${String(Math.max(1, Math.round(body.text.content.length / 1024)))} KB`,
        addedBy: "Priya Sen",
        addedAt: "Just now",
      });
    }
    if (body.sharepoint !== undefined) {
      added.push({ id: stamp(), name: `${body.sharepoint} (SharePoint, synced)`, type: "SP", size: "12 files", addedBy: "Priya Sen", addedAt: "Just now" });
    }
    p.files.unshift(...added);
    p.capacity = { usedPct: Math.min(99, (p.capacity?.usedPct ?? 0) + 3 * added.length) };
    bump(p);
    return HttpResponse.json({ items: added }, { status: 201 });
  }),
  http.delete(api("/projects/:projectId/files/:fileId"), ({ params }) => {
    const p = projectById(String(params.projectId));
    if (!p) return notFound();
    p.files = p.files.filter((f) => f.id !== params.fileId);
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(api("/projects/:id/members"), ({ params }) => {
    const p = projectById(String(params.id));
    return p ? HttpResponse.json({ items: toMembers(p) }) : notFound();
  }),
  http.get(api("/projects/:id/candidates"), ({ params }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    const taken = new Set((p.members ?? []).map((m) => m.id));
    return HttpResponse.json({ items: users.filter((x) => !taken.has(x.id)) });
  }),
  http.post(api("/projects/:id/members"), async ({ params, request }) => {
    const p = projectById(String(params.id));
    if (!p) return notFound();
    const body = (await request.json()) as { ids?: string[]; role: ProjectRole };
    const next = [...(p.members ?? [])];
    for (const id of body.ids ?? []) {
      const user = userById(id);
      if (user && !next.some((m) => m.id === id)) {
        next.push(user);
        p.roles[id] = body.role;
      }
    }
    p.members = next;
    bump(p);
    return HttpResponse.json({ items: toMembers(p) }, { status: 201 });
  }),
  http.patch(api("/projects/:projectId/members/:userId"), async ({ params, request }) => {
    const p = projectById(String(params.projectId));
    if (!p) return notFound();
    const body = (await request.json()) as { role: ProjectRole };
    p.roles[String(params.userId)] = body.role;
    return HttpResponse.json({ items: toMembers(p) });
  }),
  http.delete(api("/projects/:projectId/members/:userId"), ({ params }) => {
    const p = projectById(String(params.projectId));
    if (!p) return notFound();
    p.members = (p.members ?? []).filter((m) => m.id !== params.userId);
    p.roles = Object.fromEntries(Object.entries(p.roles).filter(([uid]) => uid !== params.userId));
    return new HttpResponse(null, { status: 204 });
  }),
];
