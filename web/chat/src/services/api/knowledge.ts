import { axiosInstance } from "services/axios/client";
import type { KnowledgeCollection, KnowledgeSearchHit } from "services/api/types";

export const listKnowledge = async (): Promise<KnowledgeCollection[]> =>
  (await axiosInstance.get<KnowledgeCollection[]>("/knowledge")).data;

export const getKnowledge = async (id: string): Promise<KnowledgeCollection> =>
  (await axiosInstance.get<KnowledgeCollection>(`/knowledge/${id}`)).data;

export const search = async (id: string, q: string): Promise<KnowledgeSearchHit[]> =>
  (await axiosInstance.get<KnowledgeSearchHit[]>(`/knowledge/${id}/search`, { params: { q } })).data;

export const addDoc = async (id: string, form: FormData): Promise<void> => {
  await axiosInstance.post(`/knowledge/${id}/docs`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
export const suggestDoc = async (id: string, form: FormData): Promise<void> => {
  await axiosInstance.post(`/knowledge/${id}/docs:suggest`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
export const review = async (
  id: string,
  did: string,
  body: { decision: "approve" | "reject"; comment?: string },
): Promise<void> => {
  await axiosInstance.post(`/knowledge/${id}/review/${did}`, body);
};
export const requestAccess = async (id: string, reason: string): Promise<void> => {
  await axiosInstance.post(`/knowledge/${id}:requestAccess`, { reason });
};
