import { axiosInstance } from "services/axios/client";
import type {
  Artifact,
  ArtifactPage,
  ArtifactVersion,
  Comment,
  Page,
  PublishRequest,
  UserRef,
  ShareRequest,
  ShareResult,
} from "services/api/types";

// ----- structured preview (no model-supplied HTML is ever rendered) ----------------
export type ArtifactPreviewBlock =
  | { type: "eyebrow"; text: string }
  | { type: "title"; text: string }
  | { type: "meta"; text: string }
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered?: boolean; items: string[] }
  | { type: "kpis"; items: Array<{ label: string; value: string }> }
  | { type: "bars"; items: Array<{ label: string; value: number; display: string; highlight?: boolean }> }
  | { type: "columns"; items: Array<{ label: string; value: number; display: string; highlight?: boolean }> }
  | { type: "flow"; steps: string[]; highlight?: number }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "calculator" };

export interface ArtifactDetail extends Artifact {
  projectName?: string;
  chatTitle?: string;
  preview: ArtifactPreviewBlock[];
  /** Version whose content is being returned. */
  viewVersion: number;
}

export interface ArtifactListItem extends Artifact {
  published: boolean;
}

export type ArtifactScope = "mine" | "shared" | "published";

export interface ListArtifactsParams {
  type?: string;
  scope?: ArtifactScope;
  q?: string;
}

export interface ExportResult {
  url: string;
  format: "md" | "txt";
}

export const listArtifacts = async (
  params: ListArtifactsParams = {},
): Promise<ArtifactPage> =>
  (await axiosInstance.get<ArtifactPage>("/artifacts", { params })).data;

export const getArtifact = async (id: string, version?: number): Promise<ArtifactDetail> =>
  (await axiosInstance.get<ArtifactDetail>(`/artifacts/${id}`, { params: { version } })).data;

export const listArtifactVersions = async (id: string): Promise<ArtifactVersion[]> =>
  (await axiosInstance.get<Page<ArtifactVersion>>(`/artifacts/${id}/versions`)).data.items;

export const restoreArtifactVersion = async (id: string, version: number): Promise<ArtifactVersion> =>
  (await axiosInstance.post<ArtifactVersion>(`/artifacts/${id}/versions/${String(version)}/restore`)).data;

export const publishArtifact = async (id: string, body: PublishRequest): Promise<ShareResult> =>
  (await axiosInstance.post<ShareResult>(`/artifacts/${id}/publish`, body)).data;

export const shareArtifact = async (id: string, body: ShareRequest): Promise<ShareResult> =>
  (await axiosInstance.post<ShareResult>(`/artifacts/${id}/share`, body)).data;

export const getArtifactComments = async (id: string): Promise<Comment[]> =>
  (await axiosInstance.get<Page<Comment>>(`/artifacts/${id}/comments`)).data.items;

export const addArtifactComment = async (id: string, body: string): Promise<Comment> =>
  (await axiosInstance.post<Comment>(`/artifacts/${id}/comments`, { body })).data;

export const exportArtifact = async (id: string, format: ExportResult["format"]): Promise<ExportResult> =>
  (await axiosInstance.post<ExportResult>(`/artifacts/${id}/export`, { format })).data;

export const duplicateArtifact = async (id: string): Promise<Artifact> =>
  (await axiosInstance.post<Artifact>(`/artifacts/${id}/duplicate`)).data;

export const deleteArtifact = async (id: string): Promise<void> => {
  await axiosInstance.delete(`/artifacts/${id}`);
};

export const listShareCandidates = async (id: string): Promise<UserRef[]> =>
  (await axiosInstance.get<Page<UserRef>>(`/artifacts/${id}/candidates`)).data.items;
