import { axiosInstance } from "services/axios/client";
import type { SearchHit } from "services/api/types";

export const globalSearch = async (q: string, types?: string[]): Promise<SearchHit[]> =>
  (await axiosInstance.get<{ hits: SearchHit[] }>("/search", {
    params: { q, types: types?.join(",") },
  })).data.hits;
