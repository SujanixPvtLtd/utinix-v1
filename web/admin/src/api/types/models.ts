// Request and response shapes for the Models & GPUs endpoints (layer: cortex).
// Modelled on the utinix-admin mockup; owned by hand. Names and numbers are illustrative.
import type { BreakdownItem, Series, Stat } from "./common";

export interface ModelRow {
  id: string;
  tier: string;
  usedFor: string;
  size: string;
  version: string;
  licence: string;
  checksum: string;
  approved: string;
  status: string;
  servedOn: string;
  origin: string;
}

export interface ModelsView {
  items: ModelRow[];
  tiers: string[];
  packages: string[];
  origins: string[];
}

export interface ModelDetail {
  model: ModelRow;
  approvedBy: string;
  benchmarks: BreakdownItem[];
  actions: ("approve" | "reject" | "retire")[];
}

export interface ModelAction {
  action: "approve" | "reject" | "retire";
}

export interface ModelSubmit {
  tier: string;
  package: string;
  origin: string;
}

export interface OriginPolicy {
  approvedOnly: boolean;
  signedPackages: boolean;
  retestOnUpgrade: boolean;
  origins: { id: string; origin: string; policy: "Allow" | "Deny"; models: number }[];
}

export interface PoolRow {
  id: string;
  name: string;
  hardware: string;
  serving: string;
  gpuUse: number;
  memory: number;
  queue: number;
  tokensPerSecond: number;
  health: string;
  profile: string;
  note: string | null;
}

export interface ServingView {
  stats: Stat[];
  pools: PoolRow[];
}

export interface PoolDetail {
  pool: PoolRow;
  gpus: { id: string; use: number }[];
}

export interface PoolAction {
  action: "drain" | "restart" | "add-gpu";
}

export interface CapacityPlan {
  profile: "S" | "M" | "L";
  gpus80: number;
  gpus48: number;
  have80: number;
  have48: number;
  enough: boolean;
  forecast: Series;
}

export interface AdapterRow {
  id: string;
  name: string;
  base: string;
  data: string;
  result: string;
  status: string;
  trained: string;
  owner: string;
}

export interface AdaptersView {
  items: AdapterRow[];
  bases: string[];
  sources: string[];
}

export interface AdapterJob {
  name: string;
  base: string;
  data: string;
}
