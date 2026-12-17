import { axiosInstance } from "services/axios/client";
import type { Notification } from "services/api/types";

export const listNotifications = async (unread?: boolean): Promise<Notification[]> =>
  (await axiosInstance.get<{ items: Notification[] }>("/notifications", { params: { unread } })).data.items;

export const readAll = async (): Promise<void> => {
  await axiosInstance.post("/notifications:readAll");
};

export const ack = async (id: string): Promise<void> => {
  await axiosInstance.post(`/notifications/${id}:ack`);
};
