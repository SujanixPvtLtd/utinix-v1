import { axiosInstance } from "services/axios/client";
import type { Source } from "services/api/types";

export const getSource = async (id: string): Promise<Source> =>
  (await axiosInstance.get<Source>(`/sources/${id}`)).data;
