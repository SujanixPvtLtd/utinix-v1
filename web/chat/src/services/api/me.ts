import { axiosInstance } from "services/axios/client";
import type {
  Me,
  Appearance,
  Usage,
  Memory,
  Style,
  SavedPrompt,
  JobRef,
  LimitRequest,
} from "services/api/types";

export const getMe = async (): Promise<Me> => (await axiosInstance.get<Me>("/me")).data;

export const getAppearance = async (): Promise<Appearance> =>
  (await axiosInstance.get<Appearance>("/me/appearance")).data;

export const patchAppearance = async (patch: Partial<Appearance>): Promise<Appearance> =>
  (await axiosInstance.patch<Appearance>("/me/appearance", patch)).data;

export const getUsage = async (): Promise<Usage> =>
  (await axiosInstance.get<Usage>("/me/usage")).data;

export const requestLimit = async (body: LimitRequest): Promise<JobRef> =>
  (await axiosInstance.post<JobRef>("/me/limits:request", body)).data;

export const getMemory = async (): Promise<Memory[]> =>
  (await axiosInstance.get<Memory[]>("/me/memory")).data;

export const addMemory = async (text: string): Promise<Memory> =>
  (await axiosInstance.post<Memory>("/me/memory", { text })).data;

export const patchMemory = async (id: string, text: string): Promise<Memory> =>
  (await axiosInstance.patch<Memory>(`/me/memory/${id}`, { text })).data;

export const deleteMemory = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/me/memory/${id}`);
};

export const clearMemory = async (): Promise<void> => {
  await axiosInstance.post(`/me/memory:clear`);
};

export const getStyles = async (): Promise<Style[]> =>
  (await axiosInstance.get<Style[]>("/me/styles")).data;

export const getPrompts = async (): Promise<SavedPrompt[]> =>
  (await axiosInstance.get<SavedPrompt[]>("/me/prompts")).data;
