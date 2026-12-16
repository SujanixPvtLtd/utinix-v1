import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { notifications, type MockNotification } from "data/notifications";

const api = (p: string): string => `${apiBase}${p}`;

export const notificationsHandlers = [
  http.get(api("/notifications"), ({ request }) => {
    const url = new URL(request.url);
    const unread = url.searchParams.get("unread");
    const list = unread === "true"
      ? notifications.filter((n: MockNotification) => !n.read)
      : notifications;
    return HttpResponse.json({ notifications: list, unreadCount: notifications.filter((n: MockNotification) => !n.read).length });
  }),
  http.post(api("/notifications/:id/read"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
  http.post(api("/notifications/read-all"), () =>
    new HttpResponse(null, { status: 204 }),
  ),
];
