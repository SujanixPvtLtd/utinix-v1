import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { mockNotifications } from "data/notifications";

const api = (p: string): string => `${apiBase}${p}`;

// `GET /notifications` is served by the generic resource handlers (`{ items }` envelope) from the
// same in-memory list, so only the mutations live here.
export const notificationsHandlers = [
  http.post(api("/notifications\\:readAll"), () => {
    mockNotifications.forEach((n) => {
      n.read = true;
    });
    return HttpResponse.json({ ok: true });
  }),
  http.post(api("/notifications/:id\\:ack"), ({ params }) => {
    const n = mockNotifications.find((x) => x.id === params.id);
    if (n) n.read = true;
    return HttpResponse.json({ ok: true });
  }),
];
