import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { connectorById, connectors } from "data/connectors";

const api = (p: string): string => `${apiBase}${p}`;

export const connectorsHandlers = [
  http.get(api("/connectors"), () => HttpResponse.json({ connectors })),
  http.get(api("/connectors/:id"), ({ params }) => {
    const c = connectorById(String(params.id));
    return c ? HttpResponse.json(c) : new HttpResponse(null, { status: 404 });
  }),
  http.post(api("/connectors/:id/connect"), ({ params }) => {
    const c = connectorById(String(params.id));
    if (!c) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ ...c, status: "connected" });
  }),
  http.post(api("/connectors/:id/disconnect"), ({ params }) => {
    const c = connectorById(String(params.id));
    if (!c) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ ...c, status: "available" });
  }),
  http.post(api("/connectors/:id/reconnect"), ({ params }) => {
    const c = connectorById(String(params.id));
    if (!c) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json({ ...c, status: "connected" });
  }),
  http.patch(api("/connectors/:id/tool-policy"), async ({ params, request }) => {
    const c = connectorById(String(params.id));
    if (!c) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as { tool: string; policy: "always" | "ask" | "blocked" };
    return HttpResponse.json({
      ...c,
      tools: c.tools.map((t) => (t.tool === body.tool ? { ...t, policy: body.policy } : t)),
    });
  }),
  http.post(api("/connectors/custom"), async ({ request }) => {
    const body = (await request.json()) as { name: string; endpoint: string };
    return HttpResponse.json({
      id: `cx-${Math.random().toString(36).slice(2, 6)}`,
      name: body.name,
      shortName: body.name.slice(0, 3).toUpperCase(),
      category: "custom-mcp",
      status: "available",
      tone: "mut",
      desc: `Custom MCP · ${body.endpoint}`,
      custom: true,
      tools: [],
    });
  }),
];
