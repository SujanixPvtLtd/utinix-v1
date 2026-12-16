import { axiosInstance } from "services/axios/client";
import type {
  Project,
  ProjectCreate,
  ProjectFile,
  ProjectMember,
  ProjectMemberInvite,
  ProjectPage,
  ProjectPatch,
  Activity,
} from "services/api/types";

export interface ListProjectsParams {
  tab?: "mine" | "shared" | "archived";
  q?: string;
  cursor?: string;
}

export const listProjects = async (params: ListProjectsParams = {}): Promise<ProjectPage> =>
  (await axiosInstance.get<ProjectPage>("/projects", { params })).data;

export const getProject = async (id: string): Promise<Project> =>
  (await axiosInstance.get<Project>(`/projects/${id}`)).data;

export const createProject = async (body: ProjectCreate): Promise<Project> =>
  (await axiosInstance.post<Project>("/projects", body)).data;

export const patchProject = async (id: string, patch: ProjectPatch): Promise<Project> =>
  (await axiosInstance.patch<Project>(`/projects/${id}`, patch)).data;

export const archiveProject = async (id: string): Promise<void> => {
  await axiosInstance.post(`/projects/${id}:archive`);
};
export const deleteProject = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/projects/${id}`);
};

export const listProjectFiles = async (id: string): Promise<ProjectFile[]> =>
  (await axiosInstance.get<ProjectFile[]>(`/projects/${id}/files`)).data;

export const addProjectFile = async (id: string, form: FormData): Promise<ProjectFile> =>
  (await axiosInstance.post<ProjectFile>(`/projects/${id}/files`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  })).data;

export const deleteProjectFile = async (id: string, fileId: string): Promise<void> => {
  await axiosInstance.delete(`/projects/${id}/files/${fileId}`);
};

export const listProjectMembers = async (id: string): Promise<ProjectMember[]> =>
  (await axiosInstance.get<ProjectMember[]>(`/projects/${id}/members`)).data;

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
  (await axiosInstance.get<Activity[]>(`/projects/${id}/activity`)).data;
