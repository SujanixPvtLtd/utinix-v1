import type { Capabilities } from "services/api/types";

export const capabilities: Capabilities = {
  artifacts: true,
  webSearch: false,
  codeExec: true,
  vision: true,
  voice: false,
  research: true,
  exportMd: true,
  exportPdf: true,
  publishWorkspace: true,
  publishOrg: false,
  memory: true,
  thinkingVisible: true,
};
