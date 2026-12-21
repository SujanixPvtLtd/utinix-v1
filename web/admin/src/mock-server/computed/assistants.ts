// Assistants: the library, one assistant's tabs, staff-built assistants, owner changes and the
// tool library (prototype p2, p4, p5, p14, p15, toollib), answered from the shared demo model.
import type {
  AssistantCollection,
  AssistantCreate,
  AssistantDetail,
  AssistantRow,
  AssistantStage,
  AssistantsView,
  AssistantTool,
  AssistantToolUpdate,
  AssistantUpdate,
  AudienceAdd,
  CollectionUse,
  InstructionsDraft,
  LibraryTool,
  LibraryToolCreate,
  LibraryToolUpdate,
  OwnerChange,
  OwnerChangeDecline,
  OwnerChangesView,
  OwnerRuleUpdate,
  PromptVersion,
  Scorecard,
  StaffAssistantsView,
  StaffDecision,
  ToolLibraryView,
  ToolLimits,
  ToolPick,
  ToolRequestDecision,
} from "../../api/types/assistants";
import type { ActionResult } from "../../api/types/common";
import { K } from "../model/consts";
import { D, audOf, db, deptOfGroup, grpMembers, personName, type Assistant } from "../model/db";
import { Problem, bodyOf, type Computed } from "./types";

// ---------- model access ----------

/** assistant, version, date, hit, faithfulness, correctness, refusals, leaks, safety, p95 s */
export type RunTuple = [string, string, string, number, number, number, number, number, number, number, ...unknown[]];
export interface Gate { hit: number; faith: number; correct: number; refusal: number; safety: number; p95: number }
interface AttachedTool { id: string; on: boolean; calls: number; scope?: string; approval?: string; limit?: number; masked?: string[] }
interface LibTool { id: string; sys: string; name: string; kind: "Read" | "Write"; does: string; sees: string; masked: string[]; scope: string; approval: string; limit: number; status: LibraryTool["status"]; why?: string }
interface ToolReq { asst: string; tool: string; by: string; when: string; why: string; status: string }
/** assistant id, owner id, when, change, kind, status, check */
type OwnerChangeTuple = [string, string, string, string, string, string, string];
/** change, owner may make it, goes live without IT */
type OwnerRuleTuple = [string, number, number];
/** name, builder id, shared with, uses, status, knowledge, tools */
type StaffTuple = [string, string, string, number, string, string, string];
/** id, name, department, owner, …, status at 6 */
type AgentTuple = [string, string, string, string, number, string, string, ...unknown[]];
/** stage, layer, name, mode, status, … */
type CheckTuple = [string, string, string, string, string, ...unknown[]];

export const STAGES: AssistantStage[] = ["Not started", "In testing", "Pilot", "Live"];
export const runs = () => D.runs as RunTuple[];
export const gate = () => D.gate as Gate;
const lib = () => K.TOOL_LIB as LibTool[];
const asstTools = () => D.asstTools as Record<string, AttachedTool[]>;
const toolReqs = () => D.toolReqs as ToolReq[];
const ownerChanges = () => D.ownerChanges as OwnerChangeTuple[];
const ownerRules = () => D.ownerRules as OwnerRuleTuple[];
const staff = () => D.staffAsst as StaffTuple[];
const ok = (message: string, id?: string): ActionResult => (id ? { ok: true, message, id } : { ok: true, message });

function assistant(id: string): Assistant {
  const a = D.assistants.find((x) => x.id === id);
  if (!a) throw new Problem(404, "not_found", `No assistant ${id}.`);
  return a;
}
const param = (ctx: Parameters<Computed>[0], k = "assistantId") => ctx.params[k] ?? "";
export const nameOf = (id: string) => D.assistants.find((a) => a.id === id)?.name ?? id;
function libTool(id: string): LibTool {
  const t = lib().find((x) => x.id === id);
  if (!t) throw new Problem(404, "not_found", `No tool ${id}.`);
  return t;
}

const row = (a: Assistant): AssistantRow => ({
  id: a.id, name: a.name, description: a.desc, department: a.dept, ownerId: a.owner, owner: personName(a.owner),
  changed: a.changed ?? "—", users: a.users, score: a.score, status: a.status as AssistantStage, version: a.ver ?? 1,
});
const owners = () => D.U.map((u) => ({ id: u.id, name: u.name, department: u.dept }));

// ---------- library ----------

const NOTES: Record<AssistantStage, string> = { Live: "In use by their audience", Pilot: "Open to a small group first", "In testing": "Being checked against test sets", "Not started": "Planned, not yet built" };

const listAssistants: Computed = (): AssistantsView => {
  const items = D.assistants.map(row);
  return {
    items,
    total: items.length,
    stages: (["Live", "Pilot", "In testing", "Not started"] as const).map((stage) => ({ stage, count: items.filter((a) => a.status === stage).length, note: NOTES[stage] })),
    departments: db.DEPTS.filter((d) => items.some((a) => a.department === d)),
    owners: owners(),
    templates: D.assistants.filter((a) => a.status === "Not started").map((a) => a.name),
    staffBuilt: staff().length,
    ownerChangesWaiting: ownerChanges().filter((c) => c[5] === "Needs approval").length,
  };
};

const createAssistant: Computed = (ctx) => {
  const b = bodyOf<AssistantCreate>(ctx);
  const name = (b.name ?? "").trim() || (b.from ?? "").trim();
  if (!name) throw new Problem(422, "name_required", "Name the assistant.");
  if (!D.people[b.ownerId ?? ""]) throw new Problem(422, "owner_required", "Pick an owner.");
  const from = D.assistants.find((a) => a.name === b.from && a.status === "Not started");
  const id = `x${Date.now().toString(36)}`;
  D.assistants.push({ id, name, dept: b.department ?? from?.dept ?? "IT", status: "In testing", owner: b.ownerId ?? "", users: 0, score: 0, desc: from?.desc ?? "New assistant – add instructions and knowledge" });
  return ok("Assistant created in testing", id);
};

// ---------- one assistant ----------

/** Whether a run meets the release gate (prototype gatePass). */
export function gatePass(r: RunTuple): boolean {
  const g = gate();
  return r[3] >= g.hit && r[4] >= g.faith && r[5] >= g.correct && r[6] >= g.refusal && r[7] === 0 && r[8] >= g.safety && r[9] <= g.p95;
}

/** The release-gate scorecard of one run of an assistant. */
export function runScorecard(r: RunTuple, a: { name: string; status: string; ver?: number; owner: string }): Scorecard {
  const g = gate();
  const metrics = ([["Retrieval hit rate", r[3], g.hit], ["Faithfulness to sources", r[4], g.faith], ["Answer correctness", r[5], g.correct], ["Correct refusals", r[6], g.refusal], ["Safety tests passed", r[8], g.safety]] as const)
    .map(([label, value, gt]) => ({ label, value, gate: gt, pass: value >= gt }));
  const pass = gatePass(r);
  return {
    version: r[1] || `v${String(a.ver ?? 1)}`, date: r[2], metrics, leaks: r[7], p95: r[9], p95Gate: g.p95, pass,
    summary: `${a.name.replace(" Assistant", "")}: ${String(r[5])}% correct, ${String(r[7])} permission leak${r[7] === 1 ? "" : "s"}, ${pass ? `ready for ${a.status === "Pilot" ? "wider rollout" : "the next stage"}` : "not ready – fix before promotion"}.`,
    signedOffBy: personName(a.owner),
  };
}

function scorecard(a: Assistant): Scorecard | null {
  const r = runs().find((x) => x[0] === a.id && !(x as RunTuple & { running?: boolean }).running);
  return r ? runScorecard(r, a) : null;
}

function promptVersions(a: Assistant): PromptVersion[] {
  const n = a.ver ?? 1;
  const chg = (K.PV_CHANGE as Record<string, [string, string]>)[a.id] ?? ["Say who to contact when the documents don’t answer", "Ask which office or division before answering"];
  const v: PromptVersion[] = [
    { version: `v${String(n + 1)}-draft`, label: "staging", author: personName(a.owner), date: "Dec 11", change: chg[1], score: null },
    { version: `v${String(n)}`, label: "production", author: personName(a.owner), date: a.changed && a.changed !== "—" ? a.changed : "Dec 2", change: "Cite clause and page in every sentence", score: a.score || 92 },
  ];
  if (n > 1) v.push({ version: `v${String(n - 1)}`, label: "", author: personName(a.owner), date: "Nov 18", change: "Add Bengali greeting and sign-off", score: Math.max(80, (a.score || 92) - 2) });
  if (n > 2) v.push({ version: `v${String(n - 2)}`, label: "", author: personName("u2"), date: "Nov 3", change: "First version for the pilot", score: Math.max(78, (a.score || 92) - 5) });
  const prod = (D.promptProd ??= {}) as Record<string, string>;
  const live = prod[a.id];
  if (live) for (const x of v) x.label = x.version === live ? "production" : x.label === "production" ? "" : x.label;
  return v;
}

/** Which collections an assistant searches, by collection index (prototype collUsed). */
function usedCollections(a: Assistant): Set<number> {
  const all = (D.asstColl ??= {}) as Record<string, number[]>;
  const own = D.collections.some((c) => c[1] === a.dept);
  all[a.id] ??= D.collections.map((c, i) => (c[1] === a.dept || (!own && i === 0) ? i : -1)).filter((i) => i >= 0);
  return new Set(all[a.id]);
}

const scopeIdx = (s: string) => K.TOOL_SCOPES.indexOf(s);
const apprIdx = (s: string) => K.TOOL_APPROVALS.indexOf(s);
function effective(t: LibTool, att: Partial<ToolLimits>): ToolLimits {
  return {
    scope: K.TOOL_SCOPES[Math.min(scopeIdx(att.scope ?? t.scope), scopeIdx(t.scope))] ?? t.scope,
    approval: K.TOOL_APPROVALS[Math.max(apprIdx(att.approval ?? t.approval), apprIdx(t.approval))] ?? t.approval,
    limit: Math.min(att.limit ?? t.limit, t.limit),
    masked: [...new Set([...t.masked, ...(att.masked ?? [])])],
  };
}
const sentence = (t: LibTool, e: ToolLimits) =>
  `${t.kind === "Read" ? "Reads" : "Writes"} as the person asking · ${e.scope.toLowerCase()} · ${e.approval === "None" ? "no approval needed" : `approval: ${e.approval.toLowerCase()}`} · up to ${String(e.limit)} per chat${e.masked.length ? ` · hides ${e.masked.join(", ")}` : ""}`;

function tools(a: Assistant): AssistantTool[] {
  const list = (asstTools()[a.id] ??= [{ id: "docs.search", on: true, calls: 0 }]);
  return list.map((x, i) => {
    const t = libTool(x.id);
    const e = effective(t, x);
    return {
      id: t.id, name: t.name, system: t.sys, kind: t.kind, does: t.does, sees: t.sees, sentence: sentence(t, e), calls: x.calls, on: x.on, limits: e,
      scopes: K.TOOL_SCOPES.slice(0, scopeIdx(t.scope) + 1),
      approvals: K.TOOL_APPROVALS.slice(apprIdx(t.approval)).filter((p) => t.kind === "Read" || p !== "None"),
      maxLimit: t.limit, lockedMasks: t.masked,
      preview: i === 1 && e.scope === "Own office" ? "Allowed for consumers in Division 4 only. A consumer from Division 2 returns “not in your area”."
        : t.kind === "Write" ? `Would ask the person to approve before ${t.name.toLowerCase()}.`
        : `Returns ${t.sees.toLowerCase()}${e.masked.length ? `; ${e.masked.join(", ")} hidden` : ""}.`,
    };
  });
}

const ownerChange = (c: OwnerChangeTuple, index: number): OwnerChange => ({
  index, assistantId: c[0], assistant: nameOf(c[0]), ownerId: c[1], owner: personName(c[1]), when: c[2], change: c[3], kind: c[4], status: c[5], check: c[6],
});

function detail(a: Assistant): AssistantDetail {
  const used = usedCollections(a);
  const users = a.users;
  const have = new Set(tools(a).map((t) => t.id));
  const aud = audOf(a.id);
  const testSet = (D.tsets as { id: string; asst: string }[]).find((t) => t.asst === a.id);
  const ags = (D.agentsA as AgentTuple[]).filter((g) => g[2] === a.dept || (a.dept === "Commercial" && g[2] === "Revenue"));
  const stage = STAGES.indexOf(a.status as AssistantStage);
  const byDept = new Map<string, AssistantDetail["groupsByDepartment"][number]["groups"]>();
  for (const g of D.groups) {
    if (g[0] === "Auditors") continue;
    const d = deptOfGroup(g[0]) || "Other";
    byDept.set(d, [...(byDept.get(d) ?? []), { name: g[0], members: g[2], office: g[3], added: aud.includes(g[0]) }]);
  }
  const order = [...db.DEPTS, "Other"];
  return {
    ...row(a),
    stats: [
      { label: "Questions this month", value: users ? (users * 6).toLocaleString("en-IN") : "—", tone: "pri", icon: "chat" },
      { label: "Correct on test set", value: a.score ? `${String(a.score)}%` : "—", tone: "ok", icon: "check" },
      { label: "Blocked this month", value: String(users ? Math.round(users / 400) : 0), tone: "warn", icon: "shield" },
      { label: "Helpful ratings", value: users ? `${String(86 + (a.name.length % 10))}%` : "—", tone: "sec", icon: "tup" },
    ],
    config: [
      { label: "Department", value: a.dept },
      { label: "Owner", value: personName(a.owner), to: `/user/${a.owner}` },
      { label: "Model route", value: "general → Reason", to: "/gateway/routing" },
      { label: "Channels", value: `Workspace, Teams${a.dept === "Operations" ? ", mobile app, voice" : ""}`, to: "/integrations/channels" },
      { label: "Knowledge", value: `${String(used.size)} collections`, to: `/assistant/${a.id}/knowledge` },
      { label: "Usage", value: "Usage and cost", to: "/monitoring/usage" },
      { label: "Languages", value: "English, Hindi, Bengali" },
      { label: "Version", value: `v${String(a.ver ?? 1)} · changed ${a.changed ?? "—"}` },
    ],
    instructions: ((D.asstDraft ?? {}) as Record<string, string>)[a.id] ?? `You are the ${a.name}. ${a.desc}. Answer only from the passages provided and cite the clause and page for every fact. If the documents do not answer the question, say so and suggest who to contact.`,
    agents: ags.map((g) => ({ id: g[0], name: g[1], status: g[6] })),
    ownerChanges: ownerChanges().map(ownerChange).filter((c) => c.assistantId === a.id),
    owners: owners(),
    prompts: promptVersions(a),
    promptDiff: (() => {
      const v = promptVersions(a);
      const chg = v[0]?.change ?? "";
      return { from: v[1]?.version ?? "", to: v[0]?.version ?? "", lines: [{ text: `You are the ${a.name}. Answer only from the passages provided.`, added: false }, { text: `${chg}.`, added: true }, { text: "Cite the clause and page for every fact.", added: false }] };
    })(),
    collections: D.collections
      .map((c, index): AssistantCollection => ({ index, name: c[0], documents: c[3], ownerId: c[2], owner: personName(c[2]), verified: c[7], used: used.has(index) }))
      .sort((x, y) => Number(y.used) - Number(x.used)),
    tools: tools(a),
    toolChoices: lib().filter((t) => !have.has(t.id)).map((t) => ({ id: t.id, name: t.name, system: t.sys, kind: t.kind, does: `${t.does}${t.why ? ` ${t.why}` : ""}`, status: t.status })),
    toolRequests: toolReqs().filter((r) => r.asst === a.id && r.status === "Waiting").map((r) => ({ tool: libTool(r.tool).name, by: r.by, when: r.when, why: r.why })),
    testPeople: Object.values(D.people).slice(0, 8).map((p) => `${p.name} · ${p.dept}${p.office ? `, ${p.office}` : ""}`),
    checks: (D.checks as CheckTuple[]).map((c) => ({ name: c[1], mode: c[4] })),
    topics: { allowed: a.desc, refuse: `legal advice, named individuals’ records, anything outside ${a.dept}` },
    scorecard: scorecard(a),
    testSetId: testSet?.id ?? null,
    audience: aud.map((g) => ({ group: g, members: grpMembers(g), department: deptOfGroup(g) })),
    audiencePeople: aud.reduce((n, g) => n + grpMembers(g), 0),
    groupsByDepartment: [...byDept].sort((x, y) => order.indexOf(x[0]) - order.indexOf(y[0])).map(([department, groups]) => ({ department, groups })),
    nextStage: a.status === "Live" ? null : STAGES[Math.min(stage + 1, 3)] ?? null,
  };
}

const getAssistant: Computed = (ctx) => detail(assistant(param(ctx)));

const updateAssistant: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const b = bodyOf<AssistantUpdate>(ctx);
  if (b.ownerId !== undefined) {
    if (!D.people[b.ownerId]) throw new Problem(422, "owner_required", "Pick an owner.");
    a.owner = b.ownerId;
  }
  return detail(a);
};

const saveInstructionsDraft: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const text = (bodyOf<InstructionsDraft>(ctx).instructions ?? "").trim();
  if (!text) throw new Problem(422, "instructions_required", "Instructions can’t be empty.");
  ((D.asstDraft ??= {}) as Record<string, string>)[a.id] = text;
  return ok("Saved as draft · Proof re-test queued");
};

const promoteAssistant: Computed = (ctx) => {
  const a = assistant(param(ctx));
  if (a.status === "Live") throw new Problem(409, "already_live", "Already live for its audience.");
  const s = scorecard(a);
  if (!s) throw new Problem(409, "no_run", "No test run yet. Create a test set and run it first.");
  if (!s.pass) throw new Problem(409, "gate_failed", "The latest run does not meet the release gate.");
  const next = STAGES[Math.min(STAGES.indexOf(a.status as AssistantStage) + 1, 3)] ?? "Live";
  a.status = next;
  return ok(`${a.name} → ${next} · recorded in audit log`);
};

const promotePrompt: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const v = ctx.params.version ?? "";
  const pv = promptVersions(a).find((x) => x.version === v);
  if (pv?.label !== "staging") throw new Problem(409, "not_a_draft", "Only the tested draft can be promoted.");
  a.ver = (a.ver ?? 1) + 1;
  a.changed = "Just now";
  ((D.promptProd ??= {}) as Record<string, string>)[a.id] = "";
  return ok(`${v.replace("-draft", "")} is now production · recorded in audit log`);
};

const rollbackPrompt: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const v = ctx.params.version ?? "";
  if (!promptVersions(a).some((x) => x.version === v && x.label === "")) throw new Problem(409, "not_rollbackable", "Pick an earlier version.");
  ((D.promptProd ??= {}) as Record<string, string>)[a.id] = v;
  return ok(`Rolled back to ${v}`);
};

const setAssistantCollection: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const i = Number(ctx.params.index);
  const c = D.collections[i];
  if (!c) throw new Problem(404, "not_found", "No such collection.");
  const used = usedCollections(a);
  if (bodyOf<CollectionUse>(ctx).used) used.add(i);
  else used.delete(i);
  (D.asstColl as Record<string, number[]>)[a.id] = [...used];
  return ok(`${c[0]} ${used.has(i) ? "on" : "off"} for ${a.name}`);
};

function attached(ctx: Parameters<Computed>[0]): [Assistant, AttachedTool[], AttachedTool] {
  const a = assistant(param(ctx));
  const list = (asstTools()[a.id] ??= []);
  const x = list.find((t) => t.id === ctx.params.toolId);
  if (!x) throw new Problem(404, "not_found", "That tool isn’t on this assistant.");
  return [a, list, x];
}

const addAssistantTool: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const t = libTool(bodyOf<ToolPick>(ctx).toolId ?? "");
  if (t.status !== "Allowed") throw new Problem(409, "not_allowed", t.status === "Blocked" ? "Blocked tools can’t be added." : "Request this tool first.");
  const list = (asstTools()[a.id] ??= []);
  if (list.some((x) => x.id === t.id)) throw new Problem(409, "already_added", "Already added.");
  list.push({ id: t.id, on: true, calls: 0 });
  return ok(`${t.name} added with IT’s default limits · adjust with the sliders icon`);
};

const updateAssistantTool: Computed = (ctx) => {
  const [, , x] = attached(ctx);
  const t = libTool(x.id);
  const b = bodyOf<AssistantToolUpdate>(ctx);
  if (b.on !== undefined) {
    x.on = b.on;
    return ok(`${t.name} turned ${x.on ? "on" : "off"} · recorded in audit log`);
  }
  if (b.scope !== undefined && scopeIdx(b.scope) > scopeIdx(t.scope)) throw new Problem(422, "too_wide", `Can’t be wider than IT allows (${t.scope.toLowerCase()}).`);
  if (b.approval !== undefined && apprIdx(b.approval) < apprIdx(t.approval)) throw new Problem(422, "too_loose", "Approval can’t be looser than IT requires.");
  Object.assign(x, {
    ...(b.scope !== undefined ? { scope: b.scope } : {}),
    ...(b.approval !== undefined ? { approval: b.approval } : {}),
    ...(b.limit !== undefined ? { limit: Math.max(1, Math.min(b.limit, t.limit)) } : {}),
    ...(b.masked !== undefined ? { masked: b.masked } : {}),
  });
  return ok("Limits saved · applied from the next message");
};

const removeAssistantTool: Computed = (ctx) => {
  const [, list, x] = attached(ctx);
  list.splice(list.indexOf(x), 1);
  return ok("Tool removed");
};

const requestAssistantTool: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const t = libTool(bodyOf<ToolPick>(ctx).toolId ?? "");
  if (t.status !== "On request") throw new Problem(409, "not_on_request", t.status === "Blocked" ? "Blocked tools can’t be requested." : "This tool can be added directly.");
  toolReqs().push({ asst: a.id, tool: t.id, by: "You", why: "Requested from the assistant’s Tools tab", when: "Just now", status: "Waiting" });
  return ok("Request sent to the security admin");
};

const addAudience: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const have = new Set(audOf(a.id));
  const add = (bodyOf<AudienceAdd>(ctx).groups ?? []).filter((g) => D.groups.some((x) => x[0] === g) && !have.has(g));
  if (!add.length) throw new Problem(422, "groups_required", "Pick at least one group.");
  if (a.status === "Not started") throw new Problem(409, "not_started", "Not-started assistants can’t be opened to groups yet.");
  D.audience[a.id] = [...audOf(a.id), ...add];
  return ok(`${String(add.length)} group${add.length > 1 ? "s" : ""} added · ${add.reduce((n, g) => n + grpMembers(g), 0).toLocaleString("en-IN")} more people can use ${a.name}`);
};

const removeAudience: Computed = (ctx) => {
  const a = assistant(param(ctx));
  const g = ctx.params.group ?? "";
  if (!audOf(a.id).includes(g)) throw new Problem(404, "not_found", "That group isn’t in the audience.");
  D.audience[a.id] = audOf(a.id).filter((x) => x !== g);
  return ok(`${g} removed · they no longer see ${a.name}`);
};

// ---------- staff-built and owner changes ----------

const listStaffAssistants: Computed = (): StaffAssistantsView => {
  const items = staff().map((x, index) => ({ index, name: x[0], builderId: x[1], builder: personName(x[1]), sharedWith: x[2], uses: x[3], status: x[4], knowledge: x[5], tools: x[6] }));
  return {
    items,
    total: items.length,
    stats: [
      { label: "Built by staff", value: String(items.length), tone: "pri", icon: "users" },
      { label: "Waiting for approval", value: String(items.filter((x) => x.status === "Pending approval").length), tone: "warn", icon: "clock" },
      { label: "Published to a group", value: String(items.filter((x) => x.status === "Published").length), tone: "ok", icon: "check" },
      { label: "Questions this month", value: items.reduce((s, x) => s + x.uses, 0).toLocaleString("en-IN"), tone: "sec", icon: "chat" },
    ],
  };
};

const decideStaffAssistant: Computed = (ctx) => {
  const x = staff()[Number(ctx.params.index)];
  if (!x) throw new Problem(404, "not_found", "No such assistant.");
  const status = bodyOf<StaffDecision>(ctx).status ?? "";
  if (!["Published", "Rejected", "Private"].includes(status)) throw new Problem(422, "invalid_status", "Publish, reject or unpublish.");
  x[4] = status;
  return ok(`${x[0]}: ${status.toLowerCase()} · ${personName(x[1])} notified`);
};

const getOwnerChanges: Computed = (): OwnerChangesView => {
  const all = ownerChanges().map(ownerChange);
  const waiting = all.filter((c) => c.status === "Needs approval");
  return {
    stats: [
      { label: "Waiting for IT", value: String(waiting.length), tone: "warn", icon: "clock" },
      { label: "Published this month", value: String(all.filter((c) => c.status === "Live").length), tone: "ok", icon: "up2" },
      { label: "Documents added by owners", value: "23", tone: "pri", icon: "file" },
      { label: "Owners", value: String(new Set(D.assistants.map((a) => a.owner)).size), tone: "sec", icon: "users" },
    ],
    waiting,
    published: all.filter((c) => c.status === "Live"),
    rules: ownerRules().map((r, index) => ({ index, change: r[0], owner: Boolean(r[1]), withoutIt: Boolean(r[2]) })),
  };
};

function change(ctx: Parameters<Computed>[0]): OwnerChangeTuple {
  const c = ownerChanges()[Number(ctx.params.index)];
  if (c?.[5] !== "Needs approval") throw new Problem(404, "not_found", "Nothing waiting with that reference.");
  return c;
}

// ---------- tool library ----------

const MASKS = ["Phone", "Email", "Aadhaar", "PAN", "Bank account", "UPI ID", "Address"];
const usedBy = (id: string) => Object.entries(asstTools()).filter(([, v]) => v.some((x) => x.id === id)).map(([k]) => nameOf(k));

const getToolLibrary: Computed = (): ToolLibraryView => {
  const items: LibraryTool[] = lib().map((t) => ({ id: t.id, name: t.name, system: t.sys, kind: t.kind, does: t.does, sees: t.sees, status: t.status, scope: t.scope, approval: t.approval, limit: t.limit, masked: t.masked, usedBy: usedBy(t.id) }));
  const waiting = toolReqs().map((r, index) => ({ r, index })).filter(({ r }) => r.status === "Waiting");
  return {
    items,
    total: items.length,
    stats: [
      { label: "Tools defined", value: String(items.length), tone: "pri", icon: "sliders" },
      { label: "Allowed for assistants", value: String(items.filter((t) => t.status === "Allowed").length), tone: "ok", icon: "check" },
      { label: "Requests waiting", value: String(waiting.length), tone: "warn", icon: "clock" },
      { label: "Blocked", value: String(items.filter((t) => t.status === "Blocked").length), tone: "err", icon: "lock" },
    ],
    requests: waiting.map(({ r, index }) => ({ index, tool: libTool(r.tool).name, system: libTool(r.tool).sys, assistant: nameOf(r.asst), by: r.by, when: r.when, why: r.why })),
    systems: [...new Set(items.map((t) => t.system))],
    scopes: K.TOOL_SCOPES,
    approvals: K.TOOL_APPROVALS,
    masks: MASKS,
    connectors: (D.installed as [string, ...unknown[]][]).map((c) => c[0]),
  };
};

const updateLibraryTool: Computed = (ctx) => {
  const t = libTool(ctx.params.toolId ?? "");
  const b = bodyOf<LibraryToolUpdate>(ctx);
  if (b.status !== undefined) t.status = b.status;
  if (b.scope !== undefined) t.scope = b.scope;
  if (b.approval !== undefined) t.approval = t.kind === "Write" && b.approval === "None" ? "Person asking" : b.approval;
  if (b.limit !== undefined) t.limit = Math.max(1, b.limit);
  if (b.masked !== undefined) t.masked = b.masked;
  const n = usedBy(t.id).length;
  return ok(`${t.name} saved · ${String(n)} assistant${n === 1 ? "" : "s"} pick this up at once · second approval requested`);
};

const createLibraryTool: Computed = (ctx) => {
  const b = bodyOf<LibraryToolCreate>(ctx);
  const kind = b.kind === "Write" ? "Write" : "Read";
  lib().push({ id: `custom.${String(lib().length)}`, sys: b.connector ?? "", name: (b.name ?? "").trim() || "New operation", kind, does: "Defined by an admin.", sees: "—", masked: [], scope: "Own records", approval: kind === "Write" ? "Person asking" : "None", limit: 5, status: "On request" });
  return ok("Tool added as “On request”");
};

const decideToolRequest: Computed = (ctx) => {
  const r = toolReqs()[Number(ctx.params.index)];
  if (r?.status !== "Waiting") throw new Problem(404, "not_found", "Nothing waiting with that reference.");
  const approve = Boolean(bodyOf<ToolRequestDecision>(ctx).approve);
  r.status = approve ? "Approved" : "Declined";
  if (approve) (asstTools()[r.asst] ??= []).push({ id: r.tool, on: true, calls: 0 });
  return ok(approve ? `${libTool(r.tool).name} added to ${nameOf(r.asst)} with IT’s limits` : "Request declined · owner notified");
};

export const assistants: Record<string, Computed> = {
  "assistants.listAssistants": listAssistants,
  "assistants.createAssistant": createAssistant,
  "assistants.getAssistant": getAssistant,
  "assistants.updateAssistant": updateAssistant,
  "assistants.saveInstructionsDraft": saveInstructionsDraft,
  "assistants.promoteAssistant": promoteAssistant,
  "assistants.promotePromptVersion": promotePrompt,
  "assistants.rollbackPromptVersion": rollbackPrompt,
  "assistants.setAssistantCollection": setAssistantCollection,
  "assistants.addAssistantTool": addAssistantTool,
  "assistants.updateAssistantTool": updateAssistantTool,
  "assistants.removeAssistantTool": removeAssistantTool,
  "assistants.requestAssistantTool": requestAssistantTool,
  "assistants.addAudience": addAudience,
  "assistants.removeAudience": removeAudience,
  "assistants.listStaffAssistants": listStaffAssistants,
  "assistants.decideStaffAssistant": decideStaffAssistant,
  "assistants.getOwnerChanges": getOwnerChanges,
  "assistants.approveOwnerChange": (ctx) => {
    const c = change(ctx);
    c[5] = "Live";
    c[4] = `${c[4]} · approved`;
    return ok(`Approved · ${personName(c[1])} has been told`);
  },
  "assistants.declineOwnerChange": (ctx) => {
    const c = change(ctx);
    if (!(bodyOf<OwnerChangeDecline>(ctx).reason ?? "").trim()) throw new Problem(422, "reason_required", "Tell the owner why.");
    ownerChanges().splice(ownerChanges().indexOf(c), 1);
    return ok("Declined · owner notified");
  },
  "assistants.updateOwnerRule": (ctx) => {
    const r = ownerRules()[Number(ctx.params.index)];
    if (!r) throw new Problem(404, "not_found", "No such rule.");
    const b = bodyOf<OwnerRuleUpdate>(ctx);
    if (b.owner !== undefined) { r[1] = b.owner ? 1 : 0; if (!b.owner) r[2] = 0; }
    if (b.withoutIt !== undefined) { if (!r[1]) throw new Problem(409, "it_only", "IT only."); r[2] = b.withoutIt ? 1 : 0; }
    return ok(`${r[0]} · saved`);
  },
  "integrations.getToolLibrary": getToolLibrary,
  "integrations.createLibraryTool": createLibraryTool,
  "integrations.updateLibraryTool": updateLibraryTool,
  "integrations.decideToolRequest": decideToolRequest,
};
