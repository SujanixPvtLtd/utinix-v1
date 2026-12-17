import { axiosInstance } from "services/axios/client";
import type {
  Banner,
  Capabilities,
  Model,
  Suggestions,
  Workspace,
} from "services/api/types";

export const listWorkspaces = async (): Promise<Workspace[]> =>
  (await axiosInstance.get<Workspace[]>("/workspaces")).data;

export const switchWorkspace = async (ws: string): Promise<void> => {
  await axiosInstance.post(`/workspaces/${ws}:switch`);
};

export const getSuggestions = async (ws: string): Promise<Suggestions> =>
  (await axiosInstance.get<Suggestions>(`/workspaces/${ws}/suggestions`)).data;

export const getBanners = async (ws: string): Promise<Banner[]> =>
  (await axiosInstance.get<Banner[]>(`/workspaces/${ws}/banners`)).data;

export const getCapabilities = async (): Promise<Capabilities> =>
  (await axiosInstance.get<Capabilities>("/capabilities")).data;

export const listModels = async (): Promise<Model[]> =>
  (await axiosInstance.get<Model[]>("/models")).data;
