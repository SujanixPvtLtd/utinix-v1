import { axiosInstance } from "services/axios/client";
import type {
  Activity,
  ChatSummary,
  Page,
  Project,
  ProjectCreate,
  ProjectFile,
  ProjectMember,
  ProjectMemberInvite,
  ProjectPage,
  ProjectPatch,
  UserRef,
} from "services/api/types";

export interface ListProjectsParams {
  tab?: "mine" | "shared" | "archived";
  q?: string;
}

export interface ProjectContentInput {
  files?: Array<{ name: string; sizeKb: number }>;
  text?: { title: string; content: string };
  sharepoint?: string;
}

export type ProjectPatchBody = ProjectPatch & { starred?: boolean };

export const listProjects = async (params: ListProjectsParams = {}): Promise<ProjectPage> =>
  (await axiosInstance.get<ProjectPage>("/projects", { params })).data;

export const getProject = async (id: string): Promise<Project> =>
  (await axiosInstance.get<Project>(`/projects/${id}`)).data;

export const createProject = async (body: ProjectCreate): Promise<Project> =>
  (await axiosInstance.post<Project>("/projects", body)).data;

export const patchProject = async (id: string, patch: ProjectPatchBody): Promise<Project> =>
  (await axiosInstance.patch<Project>(`/projects/${id}`, patch)).data;

export const archiveProject = async (id: string): Promise<void> => {
  await axiosInstance.post(`/projects/${id}/archive`);
};
export const deleteProject = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/projects/${id}`);
};

export const listProjectChats = async (id: string): Promise<ChatSummary[]> =>
  (await axiosInstance.get<Page<ChatSummary>>(`/projects/${id}/chats`)).data.items;

export const listProjectFiles = async (id: string): Promise<ProjectFile[]> =>
  (await axiosInstance.get<Page<ProjectFile>>(`/projects/${id}/files`)).data.items;

export const addProjectContent = async (id: string, body: ProjectContentInput): Promise<ProjectFile[]> =>
  (await axiosInstance.post<Page<ProjectFile>>(`/projects/${id}/files`, body)).data.items;

export const deleteProjectFile = async (id: string, fileId: string): Promise<void> => {
  await axiosInstance.delete(`/projects/${id}/files/${fileId}`);
};

export const listProjectMembers = async (id: string): Promise<ProjectMember[]> =>
  (await axiosInstance.get<Page<ProjectMember>>(`/projects/${id}/members`)).data.items;

export const listProjectCandidates = async (id: string): Promise<UserRef[]> =>
  (await axiosInstance.get<Page<UserRef>>(`/projects/${id}/candidates`)).data.items;

export const addProjectMember = async (
  id: string,
  body: ProjectMemberInvite,
): Promise<void> => {
  await axiosInstance.post(`/projects/${id}/members`, body);
};
export const patchProjectMember = async (
  id: string,
  uid: string,
  role: "owner" | "editor" | "chatter",
): Promise<void> => {
  await axiosInstance.patch(`/projects/${id}/members/${uid}`, { role });
};
export const removeProjectMember = async (id: string, uid: string): Promise<void> => {
  await axiosInstance.delete(`/projects/${id}/members/${uid}`);
};

export const getProjectActivity = async (id: string): Promise<Activity[]> =>
  (await axiosInstance.get<Page<Activity>>(`/projects/${id}/activity`)).data.items;
