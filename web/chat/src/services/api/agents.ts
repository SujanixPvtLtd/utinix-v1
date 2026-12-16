import { axiosInstance } from "services/axios/client";
import type { Agent, AgentCreate, AgentPage, Run } from "services/api/types";

export const listAgents = async (params: { cursor?: string } = {}): Promise<AgentPage> =>
  (await axiosInstance.get<AgentPage>("/agents", { params })).data;

export const getAgent = async (id: string): Promise<Agent> =>
  (await axiosInstance.get<Agent>(`/agents/${id}`)).data;

export const createAgent = async (body: AgentCreate): Promise<Agent> =>
  (await axiosInstance.post<Agent>("/agents", body)).data;

export const patchAgent = async (id: string, patch: Partial<Agent>): Promise<Agent> =>
  (await axiosInstance.patch<Agent>(`/agents/${id}`, patch)).data;

export const toggleAgent = async (id: string, on: boolean): Promise<void> => {
  await axiosInstance.post(`/agents/${id}:toggle`, { on });
};

export const runAgent = async (id: string, test = false): Promise<{ runId: string }> =>
  (await axiosInstance.post<{ runId: string }>(`/agents/${id}:run`, null, { params: { test } })).data;

export const listRuns = async (id: string): Promise<Run[]> =>
  (await axiosInstance.get<Run[]>(`/agents/${id}/runs`)).data;

export const getRun = async (id: string): Promise<Run> =>
  (await axiosInstance.get<Run>(`/runs/${id}`)).data;

export const stopRun = async (id: string): Promise<void> => {
  await axiosInstance.post(`/runs/${id}:stop`);
};

export const approveStep = async (
  runId: string,
  idx: number,
  body?: { overrides?: Record<string, unknown>; secondApproverId?: string },
): Promise<void> => {
  await axiosInstance.post(`/runs/${runId}/steps/${String(idx)}:approve`, body ?? {});
};
export const skipStep = async (runId: string, idx: number, reason: string): Promise<void> => {
  await axiosInstance.post(`/runs/${runId}/steps/${String(idx)}:skip`, { reason });
};
