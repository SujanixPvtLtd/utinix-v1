import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { workspaces } from "data/workspaces";
import { users } from "data/users";
import { models } from "data/models";
import { styles } from "data/styles";

const api = (p: string): string => `${apiBase}${p}`;

export const workspaceHandlers = [
  http.get(api("/workspaces"), () => HttpResponse.json({ workspaces })),
  http.get(api("/workspaces/:id"), ({ params }) => {
    const ws = workspaces.find((w) => w.id === params.id);
    return ws ? HttpResponse.json(ws) : new HttpResponse(null, { status: 404 });
  }),
  http.get(api("/workspaces/:id/members"), () =>
    HttpResponse.json({ members: users.map((u) => ({ user: u, role: u.role ?? "member" })) }),
  ),
  http.get(api("/workspaces/:id/models"), () => HttpResponse.json({ models })),
  http.get(api("/workspaces/:id/styles"), () => HttpResponse.json({ styles })),
  http.get(api("/workspaces/:id/policies"), () =>
    HttpResponse.json({
      publishScopes: ["workspace", "org"],
      requireSecondApproverINR: 10_000,
      maxUploadMB: 25,
      research: { enabled: true, monthlyLimit: 25 },
      allowCodeExec: true,
      blockedConnectors: [],
    }),
  ),
];
