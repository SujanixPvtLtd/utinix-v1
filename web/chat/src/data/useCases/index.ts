import type { UseCase, UseCasePage, UseCaseKind } from "services/api/types";
import { departments, useCaseTuples } from "./meta";

export const useCases: UseCase[] = useCaseTuples.map(([id, title, summary, assistantId, n, dept, activity, kind]) => ({
  id,
  n,
  title,
  summary,
  dept,
  deptName: departments[dept] ?? dept,
  activity,
  kind,
  ...(assistantId !== null ? { assistantId } : {}),
}));

export const filterUseCases = (q: string, kind: string, dept: string): UseCasePage => {
  const needle = q.trim().toLowerCase();
  const byKind: Record<UseCaseKind, number> = { Automate: 0, Assist: 0, New: 0 };
  useCases.forEach((c) => {
    byKind[c.kind] += 1;
  });
  return {
    items: useCases
      .filter((c) => kind === "" || kind === "All" || c.kind === kind)
      .filter((c) => dept === "" || c.dept === dept)
      .filter((c) => needle === "" || `${c.title} ${c.summary} ${c.activity} ${c.deptName}`.toLowerCase().includes(needle)),
    total: useCases.length,
    byKind,
    assistantsUsed: new Set(useCases.map((c) => c.assistantId).filter((x) => x !== undefined)).size,
    departments: Object.entries(departments).map(([id, name]) => ({ id, name })),
  };
};
