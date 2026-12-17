import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  artifactById,
  mockArtifacts,
  toArtifactListItem,
  type MockArtifact,
} from "data/artifacts";
import { userById, users } from "data/users";
import { nowIso } from "lib/time";
import type { ArtifactVersion, Comment, UserRef } from "services/api/types";
import type { ArtifactDetail } from "services/api/artifacts";

const api = (p: string): string => `${apiBase}${p}`;
const me = (): UserRef => {
  const found = userById("u1");
  if (found === undefined) throw new Error("mock user u1 missing");
  return found;
};
const notFound = (): Response => new HttpResponse(null, { status: 404 });

const toDetail = (a: MockArtifact, version: number): ArtifactDetail => ({
  ...toArtifactListItem(a),
  chatId: a.chatId,
  ...(a.projectName !== undefined && { projectName: a.projectName }),
  ...(a.chatTitle !== undefined && { chatTitle: a.chatTitle }),
  ...(a.lang !== undefined && { lang: a.lang }),
  ...(a.interactive === true && { interactive: true }),
  code: a.code ?? "",
  preview: a.preview,
  viewVersion: version,
});

export const artifactsHandlers = [
  // GET /artifacts (list root) is served by resources.ts via filterArtifacts().
  http.get(api("/artifacts/:id"), ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const v = Number(new URL(request.url).searchParams.get("version") ?? a.versions ?? 1);
    return HttpResponse.json(toDetail(a, Number.isFinite(v) ? v : (a.versions ?? 1)));
  }),
  http.patch(api("/artifacts/:id"), async ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const patch = (await request.json()) as { title?: string };
    if (patch.title !== undefined && patch.title.trim() !== "") {
      a.title = patch.title.trim();
      a.name = a.title;
    }
    return HttpResponse.json(toArtifactListItem(a));
  }),
  http.delete(api("/artifacts/:id"), ({ params }) => {
    const i = mockArtifacts.findIndex((a) => a.id === params.id);
    if (i < 0) return notFound();
    mockArtifacts.splice(i, 1);
    return new HttpResponse(null, { status: 204 });
  }),
  http.get(api("/artifacts/:id/versions"), ({ params }) => {
    const a = artifactById(String(params.id));
    return a ? HttpResponse.json({ items: a.versionList }) : notFound();
  }),
  http.post(api("/artifacts/:id/versions/:n/restore"), ({ params }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const n = Number(params.n);
    const next = (a.versions ?? 1) + 1;
    const entry: ArtifactVersion = { version: next, at: nowIso(), by: me(), note: `Restored from version ${String(n)}` };
    a.versions = next;
    a.versionList = [entry, ...a.versionList];
    a.updatedAt = nowIso();
    return HttpResponse.json(entry, { status: 201 });
  }),
  http.get(api("/artifacts/:id/comments"), ({ params }) => {
    const a = artifactById(String(params.id));
    return a ? HttpResponse.json({ items: a.comments }) : notFound();
  }),
  http.post(api("/artifacts/:id/comments"), async ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const body = (await request.json()) as { body: string };
    const c: Comment = { id: `cm_${Date.now().toString(36)}`, by: me(), at: nowIso(), body: body.body };
    a.comments = [...a.comments, c];
    return HttpResponse.json(c, { status: 201 });
  }),
  http.post(api("/artifacts/:id/publish"), async ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const body = (await request.json()) as { scope: "private" | "workspace" | "org" };
    a.visibility =
      body.scope === "org" ? "Published to org" : body.scope === "workspace" ? "Published to workspace" : "Only me";
    a.published = body.scope !== "private";
    return HttpResponse.json({ url: `https://utinix.internal/a/${a.id}`, shareId: `pub-${a.id}` });
  }),
  http.get(api("/artifacts/:id/candidates"), () =>
    HttpResponse.json({ items: users.filter((x) => x.id !== "u1") }),
  ),
  http.post(api("/artifacts/:id/share"), async ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const body = (await request.json()) as { invitees?: Array<{ id: string }> };
    const added = (body.invitees ?? [])
      .map((i) => userById(i.id))
      .filter((x): x is NonNullable<typeof x> => x !== undefined);
    a.sharedWith = [...a.sharedWith, ...added.filter((x) => !a.sharedWith.some((s) => s.id === x.id))];
    if (a.sharedWith.length > 0 && !a.published) a.visibility = `Shared with ${String(a.sharedWith.length)}`;
    return HttpResponse.json({ url: `https://utinix.internal/a/${a.id}`, shareId: `sh-${Date.now().toString(36)}` });
  }),
  http.delete(api("/artifacts/:id/share/:shareId"), () => new HttpResponse(null, { status: 204 })),
  http.post(api("/artifacts/:id/export"), async ({ params, request }) => {
    const a = artifactById(String(params.id));
    if (!a) return notFound();
    const body = (await request.json()) as { format: "md" | "txt" };
    return HttpResponse.json({ url: `/exports/${a.id}.${body.format}`, format: body.format });
  }),
  http.post(api("/artifacts/:id/duplicate"), ({ params }) => {
    const src = artifactById(String(params.id));
    if (!src) return notFound();
    const copy: MockArtifact = {
      ...src,
      id: `${src.id}_c${Date.now().toString(36)}`,
      title: `${src.title} (copy)`,
      name: `${src.title} (copy)`,
      visibility: "Only me",
      published: false,
      versions: 1,
      versionList: [{ version: 1, at: nowIso(), by: me(), note: `Copied from ${src.title}` }],
      comments: [],
      sharedWith: [],
      updatedAt: nowIso(),
    };
    mockArtifacts.unshift(copy);
    return HttpResponse.json(toArtifactListItem(copy), { status: 201 });
  }),
];
