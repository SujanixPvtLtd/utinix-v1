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

export const handlers = [
  ...meHandlers,
  ...chatHandlers,
  ...resourceHandlers,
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
];
