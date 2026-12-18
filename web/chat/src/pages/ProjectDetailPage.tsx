import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import ProjectLayout, { projectTabs, type ProjectTab } from "layouts/ProjectLayout";
import ProjectOverview from "pages/project/ProjectOverview";
import ProjectKnowledge from "pages/project/ProjectKnowledge";
import ProjectInstructions from "pages/project/ProjectInstructions";
import ProjectMembers, { type MemberRole } from "pages/project/ProjectMembers";
import ProjectSettings, { type ProjectSettingsValues } from "pages/project/ProjectSettings";
import FilePreviewDrawer, { type PreviewFile } from "components/sections/projects/FilePreviewDrawer";
import EmptyState from "components/common/EmptyState";
import { useAuth } from "providers/AuthProvider";
import { useChat } from "providers/ChatProvider";
import { paths } from "routes/paths";
import { models } from "data/models";
import {
  addProjectContent,
  addProjectMember,
  archiveProject,
  deleteProject,
  deleteProjectFile,
  patchProject,
  patchProjectMember,
  removeProjectMember,
  type ProjectContentInput,
} from "services/api/projects";
import type {
  Activity,
  ChatSummary,
  Page,
  Project,
  ProjectFile,
  ProjectMember,
  UserRef,
} from "services/api/types";

const isTab = (v: string | undefined): v is ProjectTab =>
  projectTabs.some((t) => t === v);

const toPreview = (f: ProjectFile): PreviewFile => ({
  id: f.id,
  name: f.name,
  type: f.type,
  size: f.size,
  addedBy: f.addedBy,
  addedAt: f.addedAt,
});

const ProjectDetailPage = (): JSX.Element => {
  const { id = "", tab } = useParams<{ id: string; tab?: string }>();
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();
  const { enqueueSnackbar } = useSnackbar();
  const { startNewChat } = useChat();
  const { user } = useAuth();
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const projectKey = `/projects/${id}`;
  const { data: project, error, isLoading } = useSWR<Project, Error>(id === "" ? null : projectKey);
  const { data: chats } = useSWR<Page<ChatSummary>>(id === "" ? null : `${projectKey}/chats`);
  const { data: activity } = useSWR<Page<Activity>>(id === "" ? null : `${projectKey}/activity`);
  const { data: members } = useSWR<Page<ProjectMember>>(id === "" ? null : `${projectKey}/members`);
  const { data: candidates } = useSWR<Page<UserRef>>(inviteOpen ? `${projectKey}/candidates` : null);

  if (!isTab(tab)) return <Navigate to={paths.project(id, "overview")} replace />;

  const refresh = async (): Promise<void> => {
    await mutate((k) => typeof k === "string" && (k === projectKey || k.startsWith(`${projectKey}/`) || k.startsWith("/projects?")));
  };

  const run = async (action: () => Promise<unknown>, success: string): Promise<void> => {
    try {
      await action();
      await refresh();
      enqueueSnackbar(success, { variant: "success" });
    } catch {
      enqueueSnackbar("Something went wrong. Try again.", { variant: "error" });
    }
  };

  if (error !== undefined && project === undefined) {
    return (
      <Box sx={{ px: 5, py: 6 }}>
        <EmptyState
          title="Project not found"
          subtitle="It may have been deleted, or you no longer have access."
          icon="material-symbols:folder-off-outline-rounded"
          action={{ label: "Back to projects", onClick: () => void navigate(paths.projects) }}
        />
      </Box>
    );
  }

  const memberList = members?.items ?? [];

  const focusComposer = (): void => {
    if (tab !== "overview") {
      void navigate(paths.project(id, "overview"));
      window.setTimeout(() => document.querySelector<HTMLTextAreaElement>("[data-project-composer] textarea")?.focus(), 150);
      return;
    }
    document.querySelector<HTMLTextAreaElement>("[data-project-composer] textarea")?.focus();
  };

  const sendChat = (text: string): void => {
    void startNewChat(text).then((chatId) => {
      if (chatId !== null) void navigate(paths.chat(chatId));
    });
  };

  const addContent = (body: ProjectContentInput, success: string): Promise<void> =>
    run(() => addProjectContent(id, body), success);

  const view = ((): JSX.Element => {
    if (project === undefined) return <Box sx={{ color: "text.secondary" }}>{isLoading ? "Loading..." : ""}</Box>;
    switch (tab) {
      case "overview":
        return (
          <ProjectOverview
            projectId={id}
            projectName={project.name}
            instructions={project.instr ?? ""}
            capacityPct={project.capacity?.usedPct ?? 0}
            chats={chats?.items ?? []}
            files={project.files ?? []}
            activity={activity?.items ?? []}
            onSendChat={sendChat}
            onOpenFile={(f) => { setPreview(toPreview(f)); }}
          />
        );
      case "knowledge":
        return (
          <ProjectKnowledge
            files={project.files ?? []}
            people={memberList.map((m) => m.user)}
            capacityPct={project.capacity?.usedPct ?? 0}
            onUploadFiles={(files) =>
              addContent(
                { files: files.map((f) => ({ name: f.name, sizeKb: Math.round(f.size / 1024) })) },
                `${String(files.length)} file${files.length === 1 ? "" : "s"} added`,
              )
            }
            onAddText={(title, content) => addContent({ text: { title, content } }, "Added to knowledge")}
            onLinkSharePoint={(folder) => addContent({ sharepoint: folder }, "Folder linked")}
            onSync={() => enqueueSnackbar("SharePoint folder synced - 2 new files", { variant: "info" })}
            onDelete={(f) => run(() => deleteProjectFile(id, f.id), "Removed")}
            onOpenFile={(f) => { setPreview(toPreview(f)); }}
          />
        );
      case "instructions":
        return (
          <ProjectInstructions
            key={project.instr ?? ""}
            initial={project.instr ?? ""}
            onSave={(instr) => run(() => patchProject(id, { instr }), "Instructions saved")}
          />
        );
      case "members":
        return (
          <ProjectMembers
            members={memberList}
            currentUserId={user?.id ?? ""}
            candidates={candidates?.items ?? []}
            inviteOpen={inviteOpen}
            onInviteOpenChange={setInviteOpen}
            onRoleChange={(uid, role: MemberRole) => run(() => patchProjectMember(id, uid, role), "Role updated")}
            onRemove={(uid) => run(() => removeProjectMember(id, uid), "Member removed")}
            onInvite={(ids, role) => run(() => addProjectMember(id, { ids, role }), `Invited ${String(ids.length)} ${ids.length === 1 ? "person" : "people"}`)}
          />
        );
      case "settings":
        return (
          <ProjectSettings
            key={`${project.name}|${project.desc ?? ""}|${project.defaults?.modelId ?? ""}|${String(project.allowMemberPublish)}`}
            initial={{
              name: project.name,
              desc: project.desc ?? "",
              defaultModelId: project.defaults?.modelId ?? models[0]?.id ?? "",
              allowMemberPublish: project.allowMemberPublish ?? true,
            }}
            models={models.map((m) => ({ id: m.id, name: m.name }))}
            onSave={(v: ProjectSettingsValues) =>
              run(
                () => patchProject(id, { name: v.name, desc: v.desc, defaultModelId: v.defaultModelId, allowPublish: v.allowMemberPublish }),
                "Project updated",
              )
            }
            onArchive={async () => {
              await archiveProject(id);
              await refresh();
              enqueueSnackbar("Project archived", { variant: "success" });
              void navigate(paths.projects);
            }}
            onDelete={async () => {
              await deleteProject(id);
              await refresh();
              enqueueSnackbar("Project deleted", { variant: "success" });
              void navigate(paths.projects);
            }}
          />
        );
    }
  })();

  return (
    <ProjectLayout
      projectId={id}
      project={project}
      memberCount={memberList.length || project?.members?.length || 0}
      onToggleStar={() => {
        if (project !== undefined) void run(() => patchProject(id, { starred: project.starred !== true }), project.starred === true ? "Removed from starred" : "Project starred");
      }}
      onShare={() => {
        void navigate(paths.project(id, "members"));
        setInviteOpen(true);
      }}
      onNewChat={focusComposer}
    >
      {view}
      <FilePreviewDrawer
        file={preview}
        onClose={() => { setPreview(null); }}
        onDelete={(fid) => {
          setPreview(null);
          void run(() => deleteProjectFile(id, fid), "Removed");
        }}
        onAsk={() => {
          setPreview(null);
          void navigate(paths.newChat);
        }}
      />
    </ProjectLayout>
  );
};

export default ProjectDetailPage;
