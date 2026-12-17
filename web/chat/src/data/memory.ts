import type { Memory } from "services/api/types";
import { daysAgo } from "lib/time";

export const memory: Memory[] = [
  { id: "m1", text: "Works in Billing Operations; reports to the DGM (Commercial).", addedAt: daysAgo(60), source: "manual" },
  { id: "m2", text: "Prefers Indian number formatting — lakh and crore.", addedAt: daysAgo(45), source: "inferred" },
  { id: "m3", text: "Drafts circulars in the formal COM-series style.", addedAt: daysAgo(30), source: "inferred" },
  { id: "m4", text: "Refers to divisions as A–D in summaries.", addedAt: daysAgo(14), source: "manual" },
  { id: "m5", text: "Wants a one-line takeaway at the top of data answers.", addedAt: daysAgo(10), source: "manual" },
];
