import type { Model } from "services/api/types";

export const models: Model[] = [
  { id: "reason", name: "Reason", desc: "For hard questions, analysis and drafting", contextLen: 131_072, enabled: true },
  { id: "swift", name: "Swift", desc: "Quick answers for everyday chat", contextLen: 32_768, enabled: true },
  { id: "vision", name: "Vision", desc: "Scans, meter photos and screenshots", contextLen: 32_768, enabled: true },
  { id: "bhasha", name: "Bhasha", desc: "Indian-language translation and voice", contextLen: 16_384, enabled: true },
];

export const defaultModelId = "reason";
