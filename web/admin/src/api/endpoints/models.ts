// Models & GPUs endpoints (layer: cortex). Modelled on the utinix-admin mockup; owned by hand.
import { defineEndpoint } from "../endpoint";
import type { ActionRequest, ActionResult } from "../types/common";
import type {
  AdapterJob,
  AdaptersView,
  CapacityPlan,
  ModelAction,
  ModelDetail,
  ModelsView,
  ModelSubmit,
  OriginPolicy,
  PoolAction,
  PoolDetail,
  ServingView,
} from "../types/models";

export const listModels = defineEndpoint<ModelsView>({
  id: "models.listModels",
  method: "GET",
  path: "/admin/v1/models",
  layer: "cortex",
  kind: "list",
  summary: "Every approved model with licence, version, checksum and approval, and the choices for adding one for review.",
  response: "ModelsView",
  usedBy: ["/models/catalog"],
});

export const getModel = defineEndpoint<ModelDetail, undefined, { modelId: string }>({
  id: "models.getModel",
  method: "GET",
  path: "/admin/v1/models/{modelId}",
  layer: "cortex",
  kind: "get",
  summary: "One model: package, checksum, where it is served, who approved it and its benchmarks on utility tasks.",
  response: "ModelDetail",
  pathParams: ["modelId"],
  usedBy: ["/models/catalog"],
});

export const modelAction = defineEndpoint<ActionResult, ModelAction, { modelId: string }>({
  id: "models.modelAction",
  method: "POST",
  path: "/admin/v1/models/{modelId}/actions",
  layer: "cortex",
  kind: "action",
  summary: "Approve or send back a model in review, or retire an approved one once routes move.",
  response: "ActionResult",
  request: "ModelAction",
  pathParams: ["modelId"],
  usedBy: ["/models/catalog"],
});

export const submitModel = defineEndpoint<ActionResult, ModelSubmit>({
  id: "models.submitModel",
  method: "POST",
  path: "/admin/v1/models",
  layer: "cortex",
  kind: "action",
  summary: "Add a model from the internal mirror for review. It goes to staging and runs the Proof suite first.",
  response: "ActionResult",
  request: "ModelSubmit",
  usedBy: ["/models/catalog"],
});

export const exportModelRegister = defineEndpoint<ActionResult, ActionRequest>({
  id: "models.exportModelRegister",
  method: "POST",
  path: "/admin/v1/models/actions/export",
  layer: "cortex",
  kind: "action",
  summary: "Export the model register for audit.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/models/catalog"],
});

export const getOriginPolicy = defineEndpoint<OriginPolicy>({
  id: "models.getOriginPolicy",
  method: "GET",
  path: "/admin/v1/models/origin-policy",
  layer: "cortex",
  kind: "get",
  summary: "Which publisher origins may be registered, and the package rules.",
  response: "OriginPolicy",
  usedBy: ["/models/origin"],
});

export const updateOriginPolicy = defineEndpoint<OriginPolicy, Partial<OriginPolicy>>({
  id: "models.updateOriginPolicy",
  method: "PATCH",
  path: "/admin/v1/models/origin-policy",
  layer: "cortex",
  kind: "update",
  summary: "Turn the approved-origins rule on or off.",
  response: "OriginPolicy",
  request: "Partial<OriginPolicy>",
  usedBy: ["/models/origin"],
});

export const getServing = defineEndpoint<ServingView>({
  id: "models.getServing",
  method: "GET",
  path: "/admin/v1/models/serving",
  layer: "cortex",
  kind: "get",
  summary: "GPU pools: hardware, models served, use, memory, queue, profile and health.",
  response: "ServingView",
  usedBy: ["/models/serving"],
});

export const getPool = defineEndpoint<PoolDetail, undefined, { poolId: string }>({
  id: "models.getPool",
  method: "GET",
  path: "/admin/v1/models/pools/{poolId}",
  layer: "cortex",
  kind: "get",
  summary: "One GPU pool and the use of each GPU.",
  response: "PoolDetail",
  pathParams: ["poolId"],
  usedBy: ["/models/serving"],
});

export const poolAction = defineEndpoint<ActionResult, PoolAction, { poolId: string }>({
  id: "models.poolAction",
  method: "POST",
  path: "/admin/v1/models/pools/{poolId}/actions",
  layer: "cortex",
  kind: "action",
  summary: "Drain a pool to standby, schedule a restart, or ask for another GPU.",
  response: "ActionResult",
  request: "PoolAction",
  pathParams: ["poolId"],
  usedBy: ["/models/serving"],
});

export const runHealthCheck = defineEndpoint<ActionResult, ActionRequest>({
  id: "models.runHealthCheck",
  method: "POST",
  path: "/admin/v1/models/serving/actions/health-check",
  layer: "cortex",
  kind: "action",
  summary: "Run a health check on every pool.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/models/serving"],
});

export const planCapacity = defineEndpoint<CapacityPlan>({
  id: "models.planCapacity",
  method: "GET",
  path: "/admin/v1/models/capacity",
  layer: "cortex",
  kind: "get",
  summary: "Recommended profile and GPUs for ?users=, ?reasonShare= and ?voice=, against what is serving now, and the forecast peak.",
  response: "CapacityPlan",
  usedBy: ["/models/capacity"],
});

export const sendSizingNote = defineEndpoint<ActionResult, ActionRequest>({
  id: "models.sendSizingNote",
  method: "POST",
  path: "/admin/v1/models/capacity/actions/send",
  layer: "cortex",
  kind: "action",
  summary: "Send the sizing note to the infrastructure team.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/models/capacity"],
});

export const listAdapters = defineEndpoint<AdaptersView>({
  id: "models.listAdapters",
  method: "GET",
  path: "/admin/v1/models/adapters",
  layer: "cortex",
  kind: "list",
  summary: "Adapters trained on your examples, their base model, data, test result and status.",
  response: "AdaptersView",
  usedBy: ["/models/adapters"],
});

export const createAdapterJob = defineEndpoint<ActionResult, AdapterJob>({
  id: "models.createAdapterJob",
  method: "POST",
  path: "/admin/v1/models/adapters",
  layer: "cortex",
  kind: "action",
  summary: "Queue a training job on one GPU inside your boundary.",
  response: "ActionResult",
  request: "AdapterJob",
  usedBy: ["/models/adapters"],
});

