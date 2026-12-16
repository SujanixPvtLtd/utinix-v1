export interface SitemapItem {
  key: string;
  label: string;
  icon: string;
  path: string;
  group: "pin" | "work" | "build" | "data";
  badge?: () => number | string | null;
}

export interface SitemapGroup {
  id: "pin" | "work" | "build" | "data";
  label: string;
  items: SitemapItem[];
}

export const sitemap: SitemapGroup[] = [
  {
    id: "pin",
    label: "Pinned",
    items: [
      { key: "new-chat", label: "New chat", icon: "material-symbols:add-comment-outline-rounded", path: "/", group: "pin" },
      { key: "chats", label: "Chats", icon: "material-symbols:chat-outline-rounded", path: "/chats", group: "pin" },
      { key: "tasks", label: "Tasks", icon: "material-symbols:check-circle-outline-rounded", path: "/tasks/started", group: "pin" },
    ],
  },
  {
    id: "work",
    label: "Work",
    items: [
      { key: "projects", label: "Projects", icon: "material-symbols:folder-open-outline-rounded", path: "/projects", group: "work" },
      { key: "artifacts", label: "Artifacts", icon: "material-symbols:lightbulb-outline-rounded", path: "/artifacts", group: "work" },
    ],
  },
  {
    id: "build",
    label: "Build",
    items: [
      { key: "assistants", label: "Assistants", icon: "material-symbols:robot-outline-rounded", path: "/assistants/mine", group: "build" },
      { key: "agents", label: "Agents", icon: "material-symbols:auto-awesome-motion-rounded", path: "/agents/gallery", group: "build" },
      { key: "scheduled", label: "Scheduled", icon: "material-symbols:schedule-outline-rounded", path: "/scheduled/active", group: "build" },
    ],
  },
  {
    id: "data",
    label: "Data",
    items: [
      { key: "knowledge", label: "Knowledge", icon: "material-symbols:menu-book-outline-rounded", path: "/knowledge", group: "data" },
      { key: "connectors", label: "Connectors", icon: "material-symbols:extension-outline-rounded", path: "/connectors", group: "data" },
    ],
  },
];

export interface SitemapMatch {
  key: string;
  name: string;
  path: string;
  icon: string;
}

export const sitemapForPathname = (pathname: string): SitemapMatch | null => {
  const flat: SitemapItem[] = [];
  sitemap.forEach((group) => {
    group.items.forEach((it) => flat.push(it));
  });
  const hit = flat.find((it) => pathname.startsWith(it.path));
  return hit ? { key: hit.key, name: hit.label, path: hit.path, icon: hit.icon } : null;
};
