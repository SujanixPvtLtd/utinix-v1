import { axiosInstance } from "services/axios/client";
import type { FileRef } from "services/api/types";

export const uploadFile = async (file: File): Promise<FileRef> => {
  const form = new FormData();
  form.append("file", file);
  const res = await axiosInstance.post<FileRef>("/uploads", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
};
