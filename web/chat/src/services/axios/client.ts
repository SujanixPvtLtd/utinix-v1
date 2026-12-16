import axios, { type AxiosInstance } from "axios";
import { apiBase } from "config";
import type { ApiError } from "services/api/types";

// BFF cookie flow. No Authorization header anywhere. withCredentials ensures the
// __Host-utinix_session cookie flows with every request (I-3).
export const axiosInstance: AxiosInstance = axios.create({
  baseURL: apiBase,
  withCredentials: true,
  headers: { Accept: "application/json" },
});

axiosInstance.interceptors.response.use(
  (res) => {
    const body = res.data as unknown;
    if (
      body !== null &&
      typeof body === "object" &&
      "data" in body &&
      Object.keys(body).length <= 2
    ) {
      return { ...res, data: (body as { data: unknown }).data };
    }
    return res;
  },
  (err: unknown) => {
    const e = err as {
      response?: {
        status?: number;
        data?: { code?: string; title?: string; detail?: string };
      };
      message?: string;
    };
    const status = e.response?.status ?? 0;
    const problem = e.response?.data ?? {};
    if (status === 401) {
      window.dispatchEvent(new CustomEvent("utinix:unauthorized"));
    }
    const apiError: ApiError = Object.assign(new Error(problem.title ?? e.message ?? "Request failed"), {
      status,
      code: problem.code ?? "unknown",
      title: problem.title,
      detail: problem.detail,
    });
    return Promise.reject(apiError);
  },
);
