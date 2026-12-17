import { meHandlers } from "./me";
import { chatHandlers } from "./chats";
import { resourceHandlers } from "./resources";
import { agentsHandlers } from "./agents";
import { projectsHandlers } from "./projects";
import { artifactsHandlers } from "./artifacts";
import { assistantsHandlers } from "./assistants";
import { connectorsHandlers } from "./connectors";
import { knowledgeHandlers } from "./knowledge";
import { notificationsHandlers } from "./notifications";
import { scheduledHandlers } from "./scheduled";
import { searchHandlers } from "./search";
import { sourcesHandlers } from "./sources";
import { streamHandlers } from "./stream";
import { tasksHandlers } from "./tasks";
import { uploadsHandlers } from "./uploads";
import { workspaceHandlers } from "./workspace";

// Area handlers (rich detail payloads) take precedence over the generic resource handlers,
// except for the list roots, where the list pages expect the `{ items }` envelope.
const LIST_ROOTS = new Set([
  "/projects",
  "/artifacts",
  "/assistants",
  "/agents",
  "/knowledge",
  "/connectors",
  "/scheduled",
  "/notifications",
]);
const areaHandlers = [
  ...meHandlers,
  ...chatHandlers,
  ...agentsHandlers,
  ...projectsHandlers,
  ...artifactsHandlers,
  ...assistantsHandlers,
  ...connectorsHandlers,
  ...knowledgeHandlers,
  ...notificationsHandlers,
  ...scheduledHandlers,
  ...searchHandlers,
  ...sourcesHandlers,
  ...streamHandlers,
  ...tasksHandlers,
  ...uploadsHandlers,
  ...workspaceHandlers,
].filter((h) => {
  const info = h.info as { method?: string; path?: unknown };
  if (info.method !== "GET" || typeof info.path !== "string") return true;
  return !LIST_ROOTS.has(info.path.replace(/^.*\/api\/v1/, "").replace(/^\/api\/v1/, ""));
});

export const handlers = [...areaHandlers, ...resourceHandlers];
