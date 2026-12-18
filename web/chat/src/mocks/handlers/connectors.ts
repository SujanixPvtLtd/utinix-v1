import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { hoursAgo } from "lib/time";
import {
  addCustomConnector,
  connectorById,
  setConnectorStatus,
  setToolPolicy,
  type ConnectorStatus,
  type ToolPolicy,
} from "data/connectors";

const api = (p: string): string => `${apiBase}${p}`;

// The list root GET /connectors is served by resources.ts ({ items } envelope).
const statusAction = (action: string, status: ConnectorStatus): ReturnType<typeof http.post> =>
  http.post(api(`/connectors/:id\\:${action}`), ({ params }) => {
    const c = setConnectorStatus(String(params.id), status);
    return c === undefined ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(c);
  });

export const connectorsHandlers = [
  http.get(api("/connectors/:id"), ({ params }) => {
    const c = connectorById(String(params.id));
    if (c === undefined) return new HttpResponse(null, { status: 404 });
    return HttpResponse.json(c.status === "connected" ? { ...c, account: "priya.sen", lastUsedAt: hoursAgo(2) } : c);
  }),
  statusAction("connect", "connected"),
  statusAction("disconnect", "available"),
  statusAction("reconnect", "connected"),
  http.patch(api("/connectors/:id/tools/:tool"), async ({ params, request }) => {
    const body = (await request.json()) as { policy: ToolPolicy };
    const c = setToolPolicy(String(params.id), String(params.tool), body.policy);
    return c === undefined ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(c);
  }),
  http.post(api("/connectors"), async ({ request }) => {
    const body = (await request.json()) as { name: string; mcpUrl: string };
    return HttpResponse.json(addCustomConnector(body.name, body.mcpUrl), { status: 201 });
  }),
];
