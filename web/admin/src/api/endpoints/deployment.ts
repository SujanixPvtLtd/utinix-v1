// Deployment endpoints (layer: bedrock). Modelled on the utinix-admin mockup; owned by hand.
// Nothing here reaches OT/SCADA (I-7); air-gap changes wait for a second security admin.
import { defineEndpoint } from "../endpoint";
import type { ActionRequest, ActionResult, ListResponse } from "../types/common";
import type { AirGapRequest, BackupsView, BundleUpload, EnvironmentView, NetworkView, ProvenanceRow, SecretsView, UpdateRow } from "../types/deployment";

export const getEnvironment = defineEndpoint<EnvironmentView>({
  id: "deployment.getEnvironment",
  method: "GET",
  path: "/admin/v1/deployment/environment",
  layer: "bedrock",
  kind: "get",
  summary: "Sizing tier, availability, network zone, installed bundle, sites, encryption and the health of each platform layer.",
  response: "EnvironmentView",
  usedBy: ["/deployment/environment"],
});

export const getNetwork = defineEndpoint<NetworkView>({
  id: "deployment.getNetwork",
  method: "GET",
  path: "/admin/v1/deployment/network",
  layer: "bedrock",
  kind: "get",
  summary: "Air-gap state, the firewall position and the allowed flows.",
  response: "NetworkView",
  usedBy: ["/deployment/network"],
});

export const requestAirGap = defineEndpoint<ActionResult, AirGapRequest>({
  id: "deployment.requestAirGap",
  method: "POST",
  path: "/admin/v1/deployment/network/actions/air-gap",
  layer: "bedrock",
  kind: "action",
  summary: "Ask to turn air-gap mode on or off. Takes effect only after a second security admin approves.",
  response: "ActionResult",
  request: "AirGapRequest",
  usedBy: ["/deployment/network"],
});

export const listUpdates = defineEndpoint<ListResponse<UpdateRow>>({
  id: "deployment.listUpdates",
  method: "GET",
  path: "/admin/v1/deployment/updates",
  layer: "bedrock",
  kind: "list",
  summary: "Signed update bundles, their signature check, contents and where each is installed.",
  response: "ListResponse<UpdateRow>",
  usedBy: ["/deployment/updates"],
});

export const promoteUpdate = defineEndpoint<ActionResult, ActionRequest, { bundleId: string }>({
  id: "deployment.promoteUpdate",
  method: "POST",
  path: "/admin/v1/deployment/updates/{bundleId}/actions/promote",
  layer: "bedrock",
  kind: "action",
  summary: "Promote a bundle that passed Proof in staging to production, rolling node by node.",
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["bundleId"],
  usedBy: ["/deployment/updates"],
});

export const uploadBundle = defineEndpoint<ActionResult, BundleUpload>({
  id: "deployment.uploadBundle",
  method: "POST",
  path: "/admin/v1/deployment/updates",
  layer: "bedrock",
  kind: "action",
  summary: "Upload a signed offline bundle (.utxb). Its signature is checked before it goes to staging.",
  response: "ActionResult",
  request: "BundleUpload",
  usedBy: ["/deployment/updates"],
});

export const listSecrets = defineEndpoint<SecretsView>({
  id: "deployment.listSecrets",
  method: "GET",
  path: "/admin/v1/deployment/secrets",
  layer: "bedrock",
  kind: "list",
  summary: "Encryption keys and connector credentials held in your own vault, and the rotation policy.",
  response: "SecretsView",
  usedBy: ["/deployment/keys"],
});

export const rotateSecret = defineEndpoint<ActionResult, ActionRequest, { secretId: string }>({
  id: "deployment.rotateSecret",
  method: "POST",
  path: "/admin/v1/deployment/secrets/{secretId}/actions/rotate",
  layer: "bedrock",
  kind: "action",
  summary: "Rotate a key or credential in the vault.",
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["secretId"],
  usedBy: ["/deployment/keys"],
});

export const updateSecretPolicy = defineEndpoint<SecretsView, Partial<SecretsView>>({
  id: "deployment.updateSecretPolicy",
  method: "PATCH",
  path: "/admin/v1/deployment/secrets/policy",
  layer: "bedrock",
  kind: "update",
  summary: "Turn automatic 90-day rotation on or off.",
  response: "SecretsView",
  request: "Partial<SecretsView>",
  usedBy: ["/deployment/keys"],
});

export const listProvenance = defineEndpoint<ListResponse<ProvenanceRow>>({
  id: "deployment.listProvenance",
  method: "GET",
  path: "/admin/v1/deployment/provenance",
  layer: "bedrock",
  kind: "list",
  summary: "Every component and model with its licence, source, checksum and scan date.",
  response: "ListResponse<ProvenanceRow>",
  usedBy: ["/deployment/provenance"],
});

export const exportProvenance = defineEndpoint<ActionResult, ActionRequest>({
  id: "deployment.exportProvenance",
  method: "POST",
  path: "/admin/v1/deployment/provenance/actions/export",
  layer: "bedrock",
  kind: "action",
  summary: "Export the provenance register as CSV and signed PDF.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/deployment/provenance"],
});

export const getBackups = defineEndpoint<BackupsView>({
  id: "deployment.getBackups",
  method: "GET",
  path: "/admin/v1/deployment/backups",
  layer: "bedrock",
  kind: "get",
  summary: "Backup schedule, recovery point and time, recent backups and restore tests, and any drill scheduled.",
  response: "BackupsView",
  usedBy: ["/deployment/backup"],
});

export const scheduleDrill = defineEndpoint<ActionResult, ActionRequest>({
  id: "deployment.scheduleDrill",
  method: "POST",
  path: "/admin/v1/deployment/backups/actions/drill",
  layer: "bedrock",
  kind: "action",
  summary: "Schedule a failover drill to the standby site.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/deployment/backup"],
});

