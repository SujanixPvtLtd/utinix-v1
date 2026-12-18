import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import {
  createScheduled,
  deleteScheduled,
  runScheduledNow,
  scheduledById,
  scheduledStats,
  toggleScheduled,
  updateScheduled,
  type ScheduledInput,
} from "data/scheduled";

const api = (p: string): string => `${apiBase}${p}`;
const notFound = (): Response => new HttpResponse(null, { status: 404 });

// The list root GET /scheduled is served by resources.ts ({ items } envelope).
export const scheduledHandlers = [
  // Mock-only until the contract gains GET /scheduled/stats (see the parity notes).
  http.get(api("/scheduled/stats"), () => HttpResponse.json(scheduledStats)),
  http.get(api("/scheduled/:id"), ({ params }) => {
    const s = scheduledById(String(params.id));
    return s === undefined ? notFound() : HttpResponse.json(s);
  }),
  http.post(api("/scheduled"), async ({ request }) => {
    const body = (await request.json()) as ScheduledInput;
    return HttpResponse.json(createScheduled(body), { status: 201 });
  }),
  http.patch(api("/scheduled/:id"), async ({ params, request }) => {
    const body = (await request.json()) as ScheduledInput;
    const s = updateScheduled(String(params.id), body);
    return s === undefined ? notFound() : HttpResponse.json(s);
  }),
  http.delete(api("/scheduled/:id"), ({ params }) =>
    deleteScheduled(String(params.id)) ? new HttpResponse(null, { status: 204 }) : notFound(),
  ),
  http.post(api("/scheduled/:id\\:toggle"), async ({ params, request }) => {
    const body = (await request.json()) as { on: boolean };
    const s = toggleScheduled(String(params.id), body.on);
    return s === undefined ? notFound() : HttpResponse.json(s);
  }),
  http.post(api("/scheduled/:id\\:runNow"), ({ params }) => {
    const s = runScheduledNow(String(params.id));
    return s === undefined ? notFound() : HttpResponse.json({ runId: `r_${Date.now().toString(36)}`, chatId: "c1" });
  }),
];
