export interface MockNotification {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  when: string;
  seen: boolean;
  read: boolean;
}

export const mockNotifications: MockNotification[] = [
  {
    id: "n_1",
    title: "Task waiting: Approve suspension C-0043-291",
    subtitle: "Account suspension",
    href: "/task/t_1",
    when: "10 min ago",
    seen: false,
    read: false,
  },
  {
    id: "n_2",
    title: "Dispatch disconnection notices run finished",
    subtitle: "142 notices · 0 failures",
    href: "/run/r_last",
    when: "1 h ago",
    seen: false,
    read: false,
  },
  {
    id: "n_3",
    title: "Billing rules — knowledge updated",
    subtitle: "3 new pages indexed",
    href: "/knowledge/k_billing",
    when: "Yesterday",
    seen: true,
    read: true,
  },
];

export const notifications = mockNotifications;
