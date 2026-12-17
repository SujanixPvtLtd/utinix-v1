import type { SWRConfiguration } from "swr";
import axios from "../axios/axiosInstance";

export const fetcher = async <T,>(url: string): Promise<T> => {
  const res = await axios.get<T>(url);
  return res.data;
};

export const swrConfig: SWRConfiguration = {
  fetcher,
  revalidateOnFocus: false,
  shouldRetryOnError: false,
  dedupingInterval: 2_000,
};
