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
  Profile,
  ProfilePatch,
  Capabilities,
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

export const addStyle = async (name: string, sample: string): Promise<Style> =>
  (await axiosInstance.post<Style>("/me/styles", { name, sample })).data;

export const setDefaultStyle = async (id: string): Promise<void> => {
  await axiosInstance.post(`/me/styles/${id}:default`);
};

export const deleteStyle = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/me/styles/${id}`);
};

export const getPrompts = async (): Promise<SavedPrompt[]> =>
  (await axiosInstance.get<SavedPrompt[]>("/me/prompts")).data;

export const addPrompt = async (name: string, body: string): Promise<SavedPrompt> =>
  (await axiosInstance.post<SavedPrompt>("/me/prompts", { name, body })).data;

export const deletePrompt = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/me/prompts/${id}`);
};

export const getProfile = async (): Promise<Profile> =>
  (await axiosInstance.get<Profile>("/me/profile")).data;

export const patchProfile = async (patch: ProfilePatch): Promise<Profile> =>
  (await axiosInstance.patch<Profile>("/me/profile", patch)).data;

export interface NotifPrefRowDto {
  event: string;
  label: string;
  channels: { inApp: boolean; email: boolean; teams: boolean; sms: boolean };
}

export const patchNotificationPref = async (
  event: string,
  channel: keyof NotifPrefRowDto["channels"],
  on: boolean,
): Promise<NotifPrefRowDto[]> =>
  (await axiosInstance.patch<NotifPrefRowDto[]>("/me/notification-prefs", { event, channel, on })).data;

export const patchCapabilities = async (patch: Capabilities): Promise<Capabilities> =>
  (await axiosInstance.patch<Capabilities>("/me/capabilities", patch)).data;

export const exportMyData = async (): Promise<JobRef> =>
  (await axiosInstance.post<JobRef>("/me/export")).data;

export const deleteAllChats = async (): Promise<void> => {
  await axiosInstance.delete("/chats");
};

export interface PrivacySettings {
  archiveDays: number;
  neverArchiveStarred: boolean;
  memoryOn: boolean;
  pastChats: boolean;
  helpImprove: boolean;
}

// Mock-only until the contract gains /me/privacy (see the parity notes).
export const patchPrivacy = async (patch: Partial<PrivacySettings>): Promise<void> => {
  await axiosInstance.patch("/me/privacy", patch);
};

export interface DesktopSettings {
  launchAtSignIn: boolean;
  tray: boolean;
  localFolders: boolean;
}

// Mock-only until the contract gains /me/desktop (see the parity notes).
export const patchDesktop = async (patch: Partial<DesktopSettings>): Promise<void> => {
  await axiosInstance.patch("/me/desktop", patch);
};
