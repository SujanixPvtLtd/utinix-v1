import { axiosInstance } from "services/axios/client";
import type {
  Artifact,
  ArtifactPage,
  ArtifactVersion,
  Comment,
  PublishRequest,
  ShareRequest,
  ShareResult,
} from "services/api/types";

export interface ListArtifactsParams {
  type?: string;
  scope?: "mine" | "shared" | "published";
  q?: string;
  cursor?: string;
}

export const listArtifacts = async (params: ListArtifactsParams = {}): Promise<ArtifactPage> =>
  (await axiosInstance.get<ArtifactPage>("/artifacts", { params })).data;

export const getArtifact = async (id: string, version?: number): Promise<Artifact> =>
  (await axiosInstance.get<Artifact>(`/artifacts/${id}`, { params: { version } })).data;

export const listArtifactVersions = async (id: string): Promise<ArtifactVersion[]> =>
  (await axiosInstance.get<ArtifactVersion[]>(`/artifacts/${id}/versions`)).data;

export const publishArtifact = async (id: string, body: PublishRequest): Promise<ShareResult> =>
  (await axiosInstance.post<ShareResult>(`/artifacts/${id}:publish`, body)).data;

export const shareArtifact = async (id: string, body: ShareRequest): Promise<ShareResult> =>
  (await axiosInstance.post<ShareResult>(`/artifacts/${id}:share`, body)).data;

export const getArtifactComments = async (id: string): Promise<Comment[]> =>
  (await axiosInstance.get<Comment[]>(`/artifacts/${id}/comments`)).data;

export const addArtifactComment = async (id: string, body: string): Promise<Comment> =>
  (await axiosInstance.post<Comment>(`/artifacts/${id}/comments`, { body })).data;
