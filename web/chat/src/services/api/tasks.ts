import { axiosInstance } from "services/axios/client";
import type { TaskDecision, WorkflowForm, WorkflowTask } from "services/api/types";

export const listTasks = async (inbox?: "todo" | "started" | "done"): Promise<WorkflowTask[]> =>
  (await axiosInstance.get<{ items: WorkflowTask[] }>("/tasks", { params: { inbox } })).data.items;

export const getTask = async (id: string): Promise<WorkflowTask> =>
  (await axiosInstance.get<WorkflowTask>(`/tasks/${id}`)).data;

export const decide = async (id: string, body: TaskDecision): Promise<void> => {
  await axiosInstance.post(`/tasks/${id}:decide`, body);
};

export const listForms = async (): Promise<WorkflowForm[]> =>
  (await axiosInstance.get<{ items: WorkflowForm[] }>("/workflows/forms")).data.items;

export const getForm = async (i: number): Promise<WorkflowForm> =>
  (await axiosInstance.get<WorkflowForm>(`/workflows/forms/${String(i)}`)).data;

export const startForm = async (
  i: number,
  body: { fields: Record<string, string | string[]>; attachments?: unknown[] },
): Promise<{ id: string }> =>
  (await axiosInstance.post<{ id: string }>(`/workflows/forms/${String(i)}:start`, body)).data;
