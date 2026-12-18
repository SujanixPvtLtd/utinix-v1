import { axiosInstance } from "services/axios/client";
import type { AgentCardData } from "components/sections/agents/AgentCard";
import type { AgentLevel } from "components/sections/agents/AgentLevelChip";
import type { RunStep, StepState } from "components/sections/agents/RunStepRow";

// Wire types for Agents and Runs.
//   GET /agents            -> { items: AgentCardData[] }
//   GET /agents/templates  -> { items: AgentTemplate[] }
//   GET /agents/:id        -> AgentDetail
//   GET /runs              -> { items: RunSummary[] }
//   GET /runs/:id          -> RunDetail
export type RunStatus = "running" | "waitingForYou" | "completed" | "stopped" | "failed";

export interface AgentPlanStep {
  title: string;
  kind: "read" | "check" | "write" | "think";
  tool: string;
  out: string;
}
export interface AgentToolRow {
  system: string;
  action: string;
  permitted: string;
}
export interface AgentLimits {
  maxSteps: number;
  maxMinutes: number;
  maxCostINR: number;
  maxRecords: number;
}
export interface AgentDetail extends AgentCardData {
  desc: string;
  plan: AgentPlanStep[];
  tools: AgentToolRow[];
  limits: AgentLimits;
  ownerName: string;
  pendingLevel?: AgentLevel;
  lastRunId?: string;
}
export interface AgentTemplate {
  id: string;
  name: string;
  dept: string;
  level: AgentLevel;
  desc: string;
  icon: string;
}
export interface AgentSummary {
  activeAgents: number;
  runsThisWeek: number;
  waitingForYou: number;
  savedThisMonth: string;
}
export interface AgentDraft {
  name: string;
  plan: Array<{ title: string; kind: "read" | "check" | "write" | "think" }>;
  level: AgentLevel;
  trigger: string;
  triggerOptions: string[];
  summary: string;
}
export interface AgentCreateBody {
  plan?: string[];
  name?: string;
  dept?: string;
  level?: AgentLevel;
  trigger?: string;
  desc?: string;
  templateId?: string;
}
export interface RunSummary {
  id: string;
  agentId: string;
  agentName: string;
  status: RunStatus;
  startedAt: string;
  by: string;
  test: boolean;
  done: number;
  total: number;
  costINR: number;
  /** title of the step now running, or waiting for approval */
  currentStep?: string;
}
export interface RunWaitingStep {
  index: number;
  title: string;
  fields: Array<{ label: string; value: string }>;
  requireSecondApprover: boolean;
  approvers: Array<{ id: string; name: string }>;
}
export interface RunDetail {
  id: string;
  agentId: string;
  agentName: string;
  level: AgentLevel;
  status: RunStatus;
  startedAt: string;
  by: string;
  test: boolean;
  note?: string;
  plan: RunStep[];
  waitingStep?: RunWaitingStep;
  limits: {
    steps: [number, number];
    minutes: [number, number];
    costINR: [number, number];
    records: [number, number];
  };
  outputs: Array<{ filename: string; type: string; detail: string }>;
  checks: Array<{ label: string; detail: string; ok: boolean }>;
}
export type { StepState };

export const listAgents = async (): Promise<{ items: AgentCardData[] }> =>
  (await axiosInstance.get<{ items: AgentCardData[] }>("/agents")).data;
export const listTemplates = async (): Promise<{ items: AgentTemplate[] }> =>
  (await axiosInstance.get<{ items: AgentTemplate[] }>("/agents/templates")).data;
export const getAgent = async (id: string): Promise<AgentDetail> =>
  (await axiosInstance.get<AgentDetail>(`/agents/${id}`)).data;
export const createAgent = async (body: AgentCreateBody): Promise<AgentCardData> =>
  (await axiosInstance.post<AgentCardData>("/agents", body)).data;
export const patchAgent = async (
  id: string,
  patch: { level?: AgentLevel; trigger?: string; limits?: AgentLimits },
): Promise<{ levelPendingApproval: boolean }> =>
  (await axiosInstance.patch<{ levelPendingApproval: boolean }>(`/agents/${id}`, patch)).data;
export const pauseAgent = async (id: string): Promise<void> => {
  await axiosInstance.post(`/agents/${id}/pause`);
};
export const resumeAgent = async (id: string): Promise<void> => {
  await axiosInstance.post(`/agents/${id}/resume`);
};
export const runNow = async (id: string): Promise<{ id: string }> =>
  (await axiosInstance.post<{ id: string }>(`/agents/${id}/run-now`)).data;
export const testRun = async (id: string): Promise<{ id: string }> =>
  (await axiosInstance.post<{ id: string }>(`/agents/${id}/test-run`)).data;

export const listRuns = async (agentId?: string): Promise<{ items: RunSummary[] }> =>
  (await axiosInstance.get<{ items: RunSummary[] }>("/runs", { params: agentId === undefined ? {} : { agentId } })).data;
export const getRun = async (id: string): Promise<RunDetail> =>
  (await axiosInstance.get<RunDetail>(`/runs/${id}`)).data;
export const stopRun = async (id: string): Promise<void> => {
  await axiosInstance.post(`/runs/${id}/stop`);
};
export const approveStep = async (
  runId: string,
  index: number,
  body: { overrides?: Record<string, string>; secondApproverId?: string },
): Promise<void> => {
  await axiosInstance.post(`/runs/${runId}/approve-step`, { index, ...body });
};
export const skipStep = async (runId: string, index: number): Promise<void> => {
  await axiosInstance.post(`/runs/${runId}/skip-step`, { index });
};

export const getAgentSummary = async (): Promise<AgentSummary> =>
  (await axiosInstance.get<AgentSummary>("/agents/summary")).data;
export const draftAgent = async (goal: string): Promise<AgentDraft> =>
  (await axiosInstance.post<AgentDraft>("/agents/draft", { goal })).data;
