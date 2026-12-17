import { axiosInstance } from "services/axios/client";
import type { Connector, CustomConnectorCreate, ToolPolicy } from "services/api/types";

export const listConnectors = async (category?: string): Promise<Connector[]> =>
  (await axiosInstance.get<{ items: Connector[] }>("/connectors", { params: { category } })).data.items;

export const getConnector = async (id: string): Promise<Connector> =>
  (await axiosInstance.get<Connector>(`/connectors/${id}`)).data;

export const connect = async (id: string): Promise<{ redirectUrl: string; state: string }> =>
  (await axiosInstance.post<{ redirectUrl: string; state: string }>(`/connectors/${id}:connect`)).data;

export const disconnect = async (id: string): Promise<void> => {
  await axiosInstance.post(`/connectors/${id}:disconnect`);
};

export const reconnect = async (id: string): Promise<void> => {
  await axiosInstance.post(`/connectors/${id}:reconnect`);
};

export const patchTool = async (id: string, toolKey: string, policy: ToolPolicy): Promise<void> => {
  await axiosInstance.patch(`/connectors/${id}/tools/${toolKey}`, { policy });
};

export const createCustom = async (body: CustomConnectorCreate): Promise<Connector> =>
  (await axiosInstance.post<Connector>("/connectors", body)).data;
