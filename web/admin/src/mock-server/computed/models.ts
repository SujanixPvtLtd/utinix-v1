// Models & GPUs (prototype p2): the model register, origin policy, GPU pools, the capacity planner
// and adapters, answered from the shared demo model.
import type { ActionResult } from "../../api/types/common";
import type {
  AdapterJob,
  AdapterRow,
  AdaptersView,
  CapacityPlan,
  ModelAction,
  ModelDetail,
  ModelRow,
  ModelsView,
  ModelSubmit,
  OriginPolicy,
  PoolAction,
  PoolDetail,
  PoolRow,
  ServingView,
} from "../../api/types/models";
import { D, personName } from "../model/db";
import { Problem, bodyOf, slug, type Computed } from "./types";

/** tier, usedFor, size, version, licence, status, approved, servedOn, origin, checksum */
type ModelTuple = [string, string, string, string, string, string, string, string, string, string];
/** name, hardware, serving, gpu %, memory %, queue, tokens/s, health, profile */
type PoolTuple = [string, string, string, number, number, number, number, string, string];
/** name, base, data, result, status, trained, owner */
type AdapterTuple = [string, string, string, string, string, string, string];

const models = () => D.models as ModelTuple[];
const pools = () => D.pools as PoolTuple[];
const adapters = () => D.adapters as AdapterTuple[];
const ok = (message: string): ActionResult => ({ ok: true, message });

const modelId = (m: ModelTuple) => slug(`${m[0]} ${m[3]}`);
const modelRow = (m: ModelTuple): ModelRow => ({ id: modelId(m), tier: m[0], usedFor: m[1], size: m[2], version: m[3], licence: m[4], checksum: m[9], approved: m[6], status: m[5], servedOn: m[7], origin: m[8] });

function model(id: string | undefined): ModelTuple {
  const m = models().find((x) => modelId(x) === id);
  if (!m) throw new Problem(404, "not_found", "No such model.");
  return m;
}

const listModels: Computed = (): ModelsView => ({
  items: models().map(modelRow),
  tiers: ["Reason", "Swift", "Vision", "Embed", "Rank", "Bhasha"],
  packages: ["reason-2.4-rc", "swift-2.0-beta", "bhasha-1.5"].filter((p) => !models().some((m) => m[3] === `v${p.replace(/^[a-z]+-/, "")}`)).map((p) => `${p} (signed, scanned)`),
  origins: ["India", "Approved list"],
});

const approvedBy = new Map<string, string>();

const getModel: Computed = (ctx): ModelDetail => {
  const m = model(ctx.params.modelId);
  const review = m[5] === "In review";
  return {
    model: modelRow(m),
    approvedBy: m[6] === "—" ? "" : (approvedBy.get(modelId(m)) ?? "Rahul Verma"),
    benchmarks: [
      { label: "Tariff and supply code Q&A", value: "93%", pct: 93 },
      { label: "HR rule Q&A", value: "95%", pct: 95 },
      { label: "Bengali and Hindi answers", value: "88%", pct: 88 },
      { label: "Refuses when documents are silent", value: "96%", pct: 96 },
    ],
    actions: review ? ["reject", "approve"] : m[5] === "Approved" ? ["retire"] : [],
  };
};

const modelAction: Computed = (ctx): ActionResult => {
  const m = model(ctx.params.modelId);
  const { action } = bodyOf<ModelAction>(ctx);
  if (action === "approve" || action === "reject") {
    if (m[5] !== "In review") throw new Problem(409, "not_in_review", "Only a model in review can be approved or sent back.");
    if (action === "approve") {
      m[5] = "Approved";
      m[6] = "Today";
      approvedBy.set(modelId(m), personName(D.me.id));
      return ok("Approved · recorded in the register");
    }
    m[5] = "Sent back";
    return ok("Sent back for more testing");
  }
  if (action === "retire") {
    if (m[5] !== "Approved") throw new Problem(409, "not_approved", "Only an approved model can be retired.");
    m[5] = "Retiring";
    return ok("Retirement scheduled after routes move");
  }
  throw new Problem(422, "bad_action", "Unknown action.");
};

const submitModel: Computed = (ctx): ActionResult => {
  const b = bodyOf<ModelSubmit>(ctx);
  if (b.origin && b.origin !== "India" && b.origin !== "Approved list") throw new Problem(422, "origin", "Only approved origins can be registered.");
  const pkg = (b.package ?? "").split(" ")[0] ?? "";
  const version = `v${pkg.replace(/^[a-z]+-/, "")}`;
  if (models().some((m) => m[0] === b.tier && m[3] === version)) throw new Problem(409, "exists", "That package is already in the register.");
  models().push([b.tier ?? "Reason", "Submitted for review", "—", version, "Open licence", "In review", "—", "Staging", b.origin === "India" ? "Indian publisher" : "India-approved origin", "pending"]);
  return ok("Submitted for review · Proof run queued");
};

const origin: OriginPolicy = {
  approvedOnly: true,
  signedPackages: true,
  retestOnUpgrade: true,
  origins: [
    { id: "india", origin: "India", policy: "Allow", models: 1 },
    { id: "approved", origin: "Countries on the approved list", policy: "Allow", models: 6 },
    { id: "restricted", origin: "Countries on the restricted list", policy: "Deny", models: 0 },
    { id: "unknown", origin: "Unknown origin", policy: "Deny", models: 0 },
  ],
};

const updateOriginPolicy: Computed = (ctx): OriginPolicy => {
  const b = bodyOf<OriginPolicy>(ctx);
  if (b.signedPackages === false || b.retestOnUpgrade === false) throw new Problem(403, "locked", "Signed packages and re-testing after upgrades cannot be turned off.");
  if (b.approvedOnly !== undefined) origin.approvedOnly = b.approvedOnly;
  return origin;
};

const poolNote = new Map<string, string>();
const poolRow = (p: PoolTuple): PoolRow => ({ id: slug(p[0]), name: p[0], hardware: p[1], serving: p[2], gpuUse: p[3], memory: p[4], queue: p[5], tokensPerSecond: p[6], health: p[7], profile: p[8], note: poolNote.get(slug(p[0])) ?? null });

function pool(id: string | undefined): PoolTuple {
  const p = pools().find((x) => slug(x[0]) === id);
  if (!p) throw new Problem(404, "not_found", "No such pool.");
  return p;
}

const getServing: Computed = (): ServingView => {
  const live = pools().filter((p) => p[7] !== "Standby");
  const gpus = live.reduce((n, p) => n + Number(p[1].split(" ")[0]), 0);
  const standby = pools().filter((p) => p[7] === "Standby").reduce((n, p) => n + Number(p[1].split(" ")[0]), 0);
  return {
    stats: [
      { label: `GPUs serving (+${String(standby)} standby)`, value: String(gpus), tone: "pri", icon: "server" },
      { label: "Tokens per second now", value: live.reduce((n, p) => n + p[6], 0).toLocaleString("en-IN"), tone: "sec", icon: "zap" },
      { label: "p95 time to first word", value: "1.8 s", tone: "ok", icon: "clock" },
      { label: "Pool above 85%", value: String(live.filter((p) => p[3] > 85).length), tone: "warn", icon: "alert" },
    ],
    pools: pools().map(poolRow),
  };
};

const getPool: Computed = (ctx): PoolDetail => {
  const p = pool(ctx.params.poolId);
  const n = Number(p[1].split(" ")[0]);
  return { pool: poolRow(p), gpus: Array.from({ length: n }, (_, i) => ({ id: `gpu${String(i)}`, use: Math.min(100, Math.max(0, p[3] - 8 + i * 5)) })) };
};

const poolAction: Computed = (ctx): ActionResult => {
  const p = pool(ctx.params.poolId);
  const { action } = bodyOf<PoolAction>(ctx);
  if (action === "drain") {
    if (p[7] === "Standby") throw new Problem(409, "standby", "The standby pool carries no traffic.");
    poolNote.set(slug(p[0]), "Draining to standby");
    p[7] = "Draining";
    return ok("Pool draining · traffic moving to standby");
  }
  if (action === "restart") {
    poolNote.set(slug(p[0]), "Restart scheduled tonight 02:00");
    return ok("Restart scheduled");
  }
  if (action === "add-gpu") {
    poolNote.set(slug(p[0]), "Scale-up requested · one more GPU");
    return ok("Scale-up requested");
  }
  throw new Problem(422, "bad_action", "Unknown action.");
};

const planCapacity: Computed = (ctx): CapacityPlan => {
  const num = (k: string, d: number) => {
    const v = Number(ctx.query.get(k) ?? d);
    return Number.isFinite(v) ? v : d;
  };
  const users = num("users", 1200);
  const reason = num("reasonShare", 60);
  const voice = num("voice", 150);
  const gpus80 = Math.max(2, Math.ceil((users * reason) / 100 / 220));
  const gpus48 = Math.max(2, Math.ceil(users / 900) + Math.ceil(voice / 120));
  return {
    profile: gpus80 + gpus48 <= 6 ? "S" : gpus80 + gpus48 <= 12 ? "M" : "L",
    gpus80,
    gpus48,
    have80: 4,
    have48: 4,
    enough: gpus80 <= 4 && gpus48 <= 4,
    forecast: { labels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"], values: [62, 66, 71, 92, 64, 68, 74, 95], unit: "% of capacity" },
  };
};

const adapterRow = (a: AdapterTuple): AdapterRow => ({ id: slug(a[0]), name: a[0], base: a[1], data: a[2], result: a[3], status: a[4], trained: a[5], owner: personName(a[6]) });

const listAdapters: Computed = (): AdaptersView => ({
  items: adapters().map(adapterRow),
  bases: ["Swift v1.9", "Reason v2.3", "Vision v1.2"],
  sources: ["Approved examples from a test set", "Labelled set from Lens"],
});

const createAdapterJob: Computed = (ctx): ActionResult => {
  const b = bodyOf<AdapterJob>(ctx);
  const name = (b.name ?? "").trim();
  if (!name) throw new Problem(422, "missing", "Name the adapter.");
  if (adapters().some((a) => a[0].toLowerCase() === name.toLowerCase())) throw new Problem(409, "exists", "An adapter with that name exists.");
  adapters().unshift([name, b.base ?? "Swift v1.9", b.data ?? "Approved examples from a test set", "Training · results after the Proof run", "Queued", "—", D.me.id]);
  return ok("Training job queued on Pool B (off-peak)");
};

export const modelHandlers: Record<string, Computed> = {
  "models.listModels": listModels,
  "models.getModel": getModel,
  "models.modelAction": modelAction,
  "models.submitModel": submitModel,
  "models.exportModelRegister": () => ok("Register exported for audit (PDF)"),
  "models.getOriginPolicy": () => origin,
  "models.updateOriginPolicy": updateOriginPolicy,
  "models.getServing": getServing,
  "models.getPool": getPool,
  "models.poolAction": poolAction,
  "models.runHealthCheck": () => ok("Health check passed on all pools"),
  "models.planCapacity": planCapacity,
  "models.sendSizingNote": () => ok("Sizing note sent to the infrastructure team"),
  "models.listAdapters": listAdapters,
  "models.createAdapterJob": createAdapterJob,
};
