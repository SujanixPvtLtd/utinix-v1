import type { Notification } from "services/api/types";
import { daysAgo, hoursAgo, minutesAgo } from "lib/time";

export interface MockNotification extends Notification {
  icon: string;
}

// Mutated in place by the notification handlers (mark read / mark all read).
export const mockNotifications: MockNotification[] = [
  {
    id: "n_1",
    icon: "material-symbols:task-alt-rounded",
    title: "Task waiting: Approve suspension C-0043-291",
    text: "Account suspension",
    href: "/task/t_1",
    at: minutesAgo(10),
    read: false,
  },
  {
    id: "n_2",
    icon: "material-symbols:schedule-outline-rounded",
    title: "Daily zero-consumption alert finished",
    text: "38 new accounts · 4 routes flagged",
    href: "/scheduled/active",
    at: hoursAgo(1),
    read: false,
  },
  {
    id: "n_3",
    icon: "material-symbols:warning-outline-rounded",
    title: "SAP IS-U sign-in expired",
    text: "Reconnect to keep using it in chats",
    href: "/connectors",
    at: daysAgo(1),
    read: false,
  },
  {
    id: "n_4",
    icon: "material-symbols:auto-awesome-outline-rounded",
    title: "Research report ready",
    text: "Smart-meter rollout: practices review",
    href: "/chat/c_pilot",
    at: daysAgo(6),
    read: true,
  },
];

export const notifications = mockNotifications;
