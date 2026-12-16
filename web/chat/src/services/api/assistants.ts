import { axiosInstance } from "services/axios/client";
import type {
  Assistant,
  AssistantCreate,
  AssistantDoc,
  AssistantPage,
  AssistantQA,
  AssistantTest,
  AssistantTestResult,
  AssistantVersion,
  PublishResult,
  UserRef,
} from "services/api/types";

export interface ListAssistantsParams {
  dept?: string;
  q?: string;
  scope?: "all" | "mine" | "owned";
  cursor?: string;
}
export const listAssistants = async (params: ListAssistantsParams = {}): Promise<AssistantPage> =>
  (await axiosInstance.get<AssistantPage>("/assistants", { params })).data;

export const getAssistant = async (id: string): Promise<Assistant> =>
  (await axiosInstance.get<Assistant>(`/assistants/${id}`)).data;

export const createAssistant = async (body: AssistantCreate): Promise<Assistant> =>
  (await axiosInstance.post<Assistant>("/assistants", body)).data;

export const patchAssistant = async (id: string, patch: Partial<Assistant>): Promise<Assistant> =>
  (await axiosInstance.patch<Assistant>(`/assistants/${id}`, patch)).data;

export const publishAssistant = async (id: string, comment?: string): Promise<PublishResult> =>
  (await axiosInstance.post<PublishResult>(`/assistants/${id}:publish`, { comment })).data;

export const discardDraft = async (id: string): Promise<void> => {
  await axiosInstance.post(`/assistants/${id}:discardDraft`);
};
export const tryAsDraft = async (id: string): Promise<{ chatId: string }> =>
  (await axiosInstance.post<{ chatId: string }>(`/assistants/${id}:tryAsDraft`)).data;

export const listTests = async (id: string): Promise<AssistantTest[]> =>
  (await axiosInstance.get<AssistantTest[]>(`/assistants/${id}/tests`)).data;
export const addTest = async (id: string, body: { question: string; goodAnswer: string }): Promise<AssistantTest> =>
  (await axiosInstance.post<AssistantTest>(`/assistants/${id}/tests`, body)).data;
export const runTests = async (id: string): Promise<AssistantTestResult[]> =>
  (await axiosInstance.post<AssistantTestResult[]>(`/assistants/${id}/tests:run`)).data;

export const listQa = async (id: string): Promise<AssistantQA[]> =>
  (await axiosInstance.get<AssistantQA[]>(`/assistants/${id}/qa`)).data;
export const addQa = async (id: string, body: AssistantQA): Promise<AssistantQA> =>
  (await axiosInstance.post<AssistantQA>(`/assistants/${id}/qa`, body)).data;

export const uploadDoc = async (id: string, form: FormData): Promise<AssistantDoc> =>
  (await axiosInstance.post<AssistantDoc>(`/assistants/${id}/docs`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  })).data;

export const listEditors = async (id: string): Promise<UserRef[]> =>
  (await axiosInstance.get<UserRef[]>(`/assistants/${id}/editors`)).data;
export const addEditor = async (id: string, userId: string): Promise<void> => {
  await axiosInstance.post(`/assistants/${id}/editors`, { userId });
};
export const removeEditor = async (id: string, uid: string): Promise<void> => {
  await axiosInstance.delete(`/assistants/${id}/editors/${uid}`);
};

export const listHistory = async (id: string): Promise<AssistantVersion[]> =>
  (await axiosInstance.get<AssistantVersion[]>(`/assistants/${id}/history`)).data;
