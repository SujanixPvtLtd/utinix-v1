// Re-export shim. The real client lives in ./client.ts; some modules were
// written against the Aurora-style name `axiosInstance`.
export { axiosInstance, axiosInstance as default } from "./client";
