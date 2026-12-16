import { axiosInstance } from "services/axios/client";
import type { ScheduledCreate, ScheduledTask } from "services/api/types";

export const listScheduled = async (): Promise<ScheduledTask[]> =>
  (await axiosInstance.get<ScheduledTask[]>("/scheduled")).data;

export const create = async (body: ScheduledCreate): Promise<ScheduledTask> =>
  (await axiosInstance.post<ScheduledTask>("/scheduled", body)).data;

export const patch = async (id: string, body: Partial<ScheduledTask>): Promise<void> => {
  await axiosInstance.patch(`/scheduled/${id}`, body);
};

export const toggle = async (id: string, on: boolean): Promise<void> => {
  await axiosInstance.post(`/scheduled/${id}:toggle`, { on });
};

export const runNow = async (id: string): Promise<{ runId: string; chatId: string }> =>
  (await axiosInstance.post<{ runId: string; chatId: string }>(`/scheduled/${id}:runNow`)).data;

export const remove = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/scheduled/${id}`);
};
