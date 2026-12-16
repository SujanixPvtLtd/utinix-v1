import { createBrowserRouter, Navigate } from "react-router";
import App from "../App";
import MainLayout from "layouts/main-layout/MainLayout";
import SignInPage from "pages/SignInPage";
import SignOutPage from "pages/SignOutPage";
import NotFoundPage from "pages/NotFoundPage";
import HomePage from "pages/HomePage";
import ConversationPage from "pages/ConversationPage";
import ChatListPage from "pages/ChatListPage";
import ChatListArchivedPage from "pages/ChatListArchivedPage";
import ProjectsPage from "pages/ProjectsPage";
import ProjectDetailPage from "pages/ProjectDetailPage";
import ProjectOverview from "pages/project/ProjectOverview";
import ProjectKnowledge from "pages/project/ProjectKnowledge";
import ProjectInstructions from "pages/project/ProjectInstructions";
import ProjectMembers from "pages/project/ProjectMembers";
import ProjectSettings from "pages/project/ProjectSettings";
import ArtifactsPage from "pages/ArtifactsPage";
import ArtifactDetailPage from "pages/ArtifactDetailPage";
import AssistantsPage from "pages/AssistantsPage";
import AssistantDetailPage from "pages/AssistantDetailPage";
import AssistantOverview from "pages/assistant/AssistantOverview";
import AssistantSetup from "pages/assistant/AssistantSetup";
import AssistantKnowledge from "pages/assistant/AssistantKnowledge";
import AssistantTools from "pages/assistant/AssistantTools";
import AssistantTests from "pages/assistant/AssistantTests";
import AssistantAccess from "pages/assistant/AssistantAccess";
import AssistantHistory from "pages/assistant/AssistantHistory";
import AgentsPage from "pages/AgentsPage";
import AgentNewPage from "pages/AgentNewPage";
import AgentDetailPage from "pages/AgentDetailPage";
import AgentOverview from "pages/agent/AgentOverview";
import AgentRuns from "pages/agent/AgentRuns";
import AgentSettings from "pages/agent/AgentSettings";
import RunDetailPage from "pages/RunDetailPage";
import TasksPage from "pages/TasksPage";
import TaskDetailPage from "pages/TaskDetailPage";
import StartWorkflowPage from "pages/StartWorkflowPage";
import KnowledgePage from "pages/KnowledgePage";
import KnowledgeDetailPage from "pages/KnowledgeDetailPage";
import ConnectorsPage from "pages/ConnectorsPage";
import ScheduledPage from "pages/ScheduledPage";
import SettingsPage from "pages/SettingsPage";

export const router = createBrowserRouter([
  {
    path: "/sign-in",
    element: <SignInPage />,
  },
  {
    path: "/signed-out",
    element: <SignOutPage />,
  },
  {
    path: "/",
    element: <App />,
    children: [
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: "chat/:id", element: <ConversationPage /> },
          { path: "chats", element: <ChatListPage /> },
          { path: "chats/archived", element: <ChatListArchivedPage /> },

          { path: "projects", element: <ProjectsPage /> },
          {
            path: "project/:id",
            element: <ProjectDetailPage />,
            children: [
              { index: true, element: <Navigate to="overview" replace /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "overview", element: <ProjectOverview /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "knowledge", element: <ProjectKnowledge /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "instructions", element: <ProjectInstructions /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "members", element: <ProjectMembers /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "settings", element: <ProjectSettings /> },
            ],
          },

          { path: "artifacts", element: <ArtifactsPage /> },
          { path: "artifacts/:kind", element: <ArtifactsPage /> },
          { path: "artifact/:id", element: <ArtifactDetailPage /> },

          { path: "assistants", element: <AssistantsPage /> },
          { path: "assistants/:view", element: <AssistantsPage /> },
          {
            path: "assistant/:id",
            element: <AssistantDetailPage />,
            children: [
              { index: true, element: <Navigate to="overview" replace /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "overview", element: <AssistantOverview /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "setup", element: <AssistantSetup /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "knowledge", element: <AssistantKnowledge /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "tools", element: <AssistantTools /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "tests", element: <AssistantTests /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "access", element: <AssistantAccess /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "history", element: <AssistantHistory /> },
            ],
          },

          { path: "agents", element: <Navigate to="/agents/gallery" replace /> },
          { path: "agents/new", element: <AgentNewPage /> },
          { path: "agents/:view", element: <AgentsPage /> },
          {
            path: "agent/:id",
            element: <AgentDetailPage />,
            children: [
              { index: true, element: <Navigate to="overview" replace /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "overview", element: <AgentOverview /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "runs", element: <AgentRuns /> },
              /* @ts-expect-error — section page is presentational; parent supplies props via outlet context (scaffold) */
              { path: "settings", element: <AgentSettings /> },
            ],
          },
          { path: "run/:id", element: <RunDetailPage /> },

          { path: "tasks", element: <Navigate to="/tasks/started" replace /> },
          { path: "tasks/:view", element: <TasksPage /> },
          { path: "task/:id", element: <TaskDetailPage /> },
          { path: "start/:i", element: <StartWorkflowPage /> },

          { path: "knowledge", element: <KnowledgePage /> },
          { path: "knowledge/:view", element: <KnowledgePage /> },
          { path: "knowledge/:id/*", element: <KnowledgeDetailPage /> },

          { path: "connectors", element: <ConnectorsPage /> },
          { path: "connectors/:category", element: <ConnectorsPage /> },

          { path: "scheduled", element: <Navigate to="/scheduled/active" replace /> },
          { path: "scheduled/:view", element: <ScheduledPage /> },

          { path: "settings", element: <Navigate to="/settings/profile" replace /> },
          { path: "settings/:section", element: <SettingsPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
