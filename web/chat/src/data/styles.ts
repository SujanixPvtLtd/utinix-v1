import type { Style } from "services/api/types";

export const styles: Style[] = [
  { id: "normal", name: "Normal", desc: "Default responses", builtin: true },
  { id: "concise", name: "Concise", desc: "Shorter, more direct answers", builtin: true },
  { id: "explanatory", name: "Explanatory", desc: "Teaches step by step", builtin: true },
  { id: "formal", name: "Formal circular", desc: "Official tone for notices and circulars", builtin: false },
  { id: "bilingual", name: "Bilingual (EN + BN)", desc: "English with a Bengali version below", builtin: false },
];

export const defaultStyleId = "normal";
