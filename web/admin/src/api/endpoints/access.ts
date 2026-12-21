// Generated from the utinix-admin mockup, then owned by hand. Names and numbers are illustrative.
// Users & access endpoints. Layer: keystone (see each endpoint for exceptions).
import { defineEndpoint } from "../endpoint";
import type { ListResponse, ActionResult, ActionRequest } from "../types/common";
import type {
  AccessRequest,
  AccessReview,
  AttributeMappingRow,
  CollectionAccess,
  CollectionAccessUpdate,
  ConsumersSettings,
  ConsumersSummary,
  CreateSettings,
  CreateSummary,
  Delegation,
  DelegationCreate,
  DelegationsView,
  DepartmentCreate,
  DepartmentRow,
  DepartmentsView,
  DepartmentUpdate,
  DirectorySettings,
  DirectorySummary,
  DocumentPermissionsView,
  EffectiveAccess,
  ExternalSummary,
  FeaturePermissionsUpdate,
  FeaturePermissionsView,
  FlaggedRow,
  GroupCreate,
  GroupDetail,
  GroupMembers,
  GroupsRow,
  GroupsView,
  GroupUpdate,
  Handover,
  LifecycleEvent,
  LifecycleRules,
  LifecycleView,
  PermissionTest,
  PermissionTestResult,
  RequestDecision,
  ReviewCreate,
  ReviewDecision,
  ReviewItem,
  ReviewsView,
  RoleAssignment,
  RoleAssignmentCreate,
  RolesView,
  ServiceAccount,
  ServiceAccountCreate,
  ServiceAccountsView,
  ServiceAccountUpdate,
  SessionsRow,
  SessionsSummary,
  SignInCondition,
  SignInConditionSave,
  SignInConditionsView,
  SigninSettings,
  SigninSummary,
  TemplateDelete,
  TemplateRow,
  TemplateSave,
  TemplatesView,
  TesterOptions,
  UserAccessRow,
  UserAccessView,
  UserActivityRow,
  UserActivityView,
  UserHistoryRow,
  UserHistoryView,
  UserOverviewSettings,
  UserOverviewView,
  UserSigninView,
  UsersRow,
  UsersSettings,
  UsersSummary,
  VendorAccessSettings,
  VendorAccessView,
  VendorActivityRow,
  VendorActivityRow2,
  VendorActivityView,
  VendorOverviewRow,
  VendorOverviewView,
  VendorPeopleRow,
  VendorPeopleView,
  VendorSettingsSettings,
  VendorSettingsView,
  VendorsRow,
  VendorsSummary,
} from "../types/access";

export const getUsersSummary = defineEndpoint<UsersSummary>({
  id: "access.getUsersSummary",
  method: "GET",
  path: "/admin/v1/access/users/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Users.",
  response: "UsersSummary",
  mock: "access/users.summary.json",
  usedBy: ["/access/users"],
});

export const updateUsersSettings = defineEndpoint<UsersSettings, Partial<UsersSettings>>({
  id: "access.updateUsersSettings",
  method: "PATCH",
  path: "/admin/v1/access/users/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Users & access › Users. Send only the fields that changed.",
  response: "UsersSettings",
  request: "Partial<UsersSettings>",
  mock: "access/users.summary.json",
  usedBy: ["/access/users"],
});

export const listUsers = defineEndpoint<ListResponse<UsersRow>>({
  id: "access.listUsers",
  method: "GET",
  path: "/admin/v1/access/users",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Users" table on Users & access › Users.',
  response: "ListResponse<UsersRow>",
  mock: "access/users.list.json",
  usedBy: ["/access/users"],
});

export const importCsv = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.importCsv",
  method: "POST",
  path: "/admin/v1/access/users/actions/import-csv",
  layer: "keystone",
  kind: "action",
  summary: '"Import CSV" on Users & access › Users.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/users"],
});

export const inviteDirectory = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.inviteDirectory",
  method: "POST",
  path: "/admin/v1/access/users/actions/invite-directory",
  layer: "keystone",
  kind: "action",
  summary: '"Invite from directory" on Users & access › Users.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/users"],
});

export const createUser = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.createUser",
  method: "POST",
  path: "/admin/v1/access/users/actions/create-user",
  layer: "keystone",
  kind: "action",
  summary: '"Create user" on Users & access › Users.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/users"],
});

export const getCreateSummary = defineEndpoint<CreateSummary>({
  id: "access.getCreateSummary",
  method: "GET",
  path: "/admin/v1/access/create/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Create & onboard.",
  response: "CreateSummary",
  mock: "access/create.summary.json",
  usedBy: ["/access/create"],
});

export const updateCreateSettings = defineEndpoint<CreateSettings, Partial<CreateSettings>>({
  id: "access.updateCreateSettings",
  method: "PATCH",
  path: "/admin/v1/access/create/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Users & access › Create & onboard. Send only the fields that changed.",
  response: "CreateSettings",
  request: "Partial<CreateSettings>",
  mock: "access/create.summary.json",
  usedBy: ["/access/create"],
});

export const importManyCsv = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.importManyCsv",
  method: "POST",
  path: "/admin/v1/access/create/actions/import-many-csv",
  layer: "keystone",
  kind: "action",
  summary: '"Import many from CSV" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const n1 = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.n1",
  method: "POST",
  path: "/admin/v1/access/create/actions/1",
  layer: "keystone",
  kind: "action",
  summary: '"1 Who" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const n2Details = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.n2Details",
  method: "POST",
  path: "/admin/v1/access/create/actions/2-details",
  layer: "keystone",
  kind: "action",
  summary: '"2 Details" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const n3Access = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.n3Access",
  method: "POST",
  path: "/admin/v1/access/create/actions/3-access",
  layer: "keystone",
  kind: "action",
  summary: '"3 Access" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const n4Sign = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.n4Sign",
  method: "POST",
  path: "/admin/v1/access/create/actions/4-sign",
  layer: "keystone",
  kind: "action",
  summary: '"4 Sign-in" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const n5Review = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.n5Review",
  method: "POST",
  path: "/admin/v1/access/create/actions/5-review",
  layer: "keystone",
  kind: "action",
  summary: '"5 Review" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const nextDetails = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.nextDetails",
  method: "POST",
  path: "/admin/v1/access/create/actions/next-details",
  layer: "keystone",
  kind: "action",
  summary: '"Next: Details" on Users & access › Create & onboard.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/create"],
});

export const getLifecycle = defineEndpoint<LifecycleView>({
  id: "access.getLifecycle",
  method: "GET",
  path: "/admin/v1/access/lifecycle",
  layer: "keystone",
  kind: "get",
  summary: "Joiner, mover and leaver events from HR and the directory, and the rules applied to them.",
  response: "LifecycleView",
  usedBy: ["/access/lifecycle"],
});

export const updateLifecycleRules = defineEndpoint<LifecycleRules, LifecycleRules>({
  id: "access.updateLifecycleRules",
  method: "PUT",
  path: "/admin/v1/access/lifecycle/rules",
  layer: "keystone",
  kind: "update",
  summary: "Change when joiners, movers and leavers gain and lose access. Applies from the next HRMS feed.",
  response: "LifecycleRules",
  request: "LifecycleRules",
  usedBy: ["/access/lifecycle"],
});

export const handOver = defineEndpoint<LifecycleEvent, Handover, { eventId: string }>({
  id: "access.handOver",
  method: "POST",
  path: "/admin/v1/access/lifecycle/{eventId}/handover",
  layer: "keystone",
  kind: "action",
  summary: "Give what a leaver or mover owns to new owners, who are told and can pass it on.",
  response: "LifecycleEvent",
  request: "Handover",
  pathParams: ["eventId"],
  usedBy: ["/access/lifecycle"],
});

export const listDelegations = defineEndpoint<DelegationsView>({
  id: "access.listDelegations",
  method: "GET",
  path: "/admin/v1/access/delegations",
  layer: "keystone",
  kind: "list",
  summary: "Leave cover and additional charge, with who and what can be delegated.",
  response: "DelegationsView",
  usedBy: ["/access/delegations"],
});

export const createDelegation = defineEndpoint<Delegation, DelegationCreate>({
  id: "access.createDelegation",
  method: "POST",
  path: "/admin/v1/access/delegations",
  layer: "keystone",
  kind: "action",
  summary: "Let one officer act for another for a set time. Both are told; actions are recorded as on behalf of.",
  response: "Delegation",
  request: "DelegationCreate",
  usedBy: ["/access/delegations"],
});

export const endDelegation = defineEndpoint<Delegation, ActionRequest, { delegationId: string }>({
  id: "access.endDelegation",
  method: "POST",
  path: "/admin/v1/access/delegations/{delegationId}/actions/end",
  layer: "keystone",
  kind: "action",
  summary: "End a delegation now. Actions already taken stay recorded.",
  response: "Delegation",
  request: "ActionRequest",
  pathParams: ["delegationId"],
  usedBy: ["/access/delegations"],
});

export const getReviews = defineEndpoint<ReviewsView>({
  id: "access.getReviews",
  method: "GET",
  path: "/admin/v1/access/reviews",
  layer: "keystone",
  kind: "get",
  summary: "Access reviews, the grants waiting on a decision in the current one, and reviewers who haven’t finished.",
  response: "ReviewsView",
  usedBy: ["/access/reviews"],
});

export const scheduleReview = defineEndpoint<AccessReview, ReviewCreate>({
  id: "access.scheduleReview",
  method: "POST",
  path: "/admin/v1/access/reviews",
  layer: "keystone",
  kind: "action",
  summary: "Schedule an access review. Reviewers are told on the start date.",
  response: "AccessReview",
  request: "ReviewCreate",
  usedBy: ["/access/reviews"],
});

export const cancelReview = defineEndpoint<ActionResult, undefined, { reviewId: string }>({
  id: "access.cancelReview",
  method: "DELETE",
  path: "/admin/v1/access/reviews/{reviewId}",
  layer: "keystone",
  kind: "action",
  summary: "Cancel a review that has not started.",
  response: "ActionResult",
  pathParams: ["reviewId"],
  usedBy: ["/access/reviews"],
});

export const decideReviewItem = defineEndpoint<ReviewItem, ReviewDecision, { itemId: string }>({
  id: "access.decideReviewItem",
  method: "PUT",
  path: "/admin/v1/access/reviews/items/{itemId}/decision",
  layer: "keystone",
  kind: "update",
  summary: "Keep or remove one grant in the current review, or undo the decision.",
  response: "ReviewItem",
  request: "ReviewDecision",
  pathParams: ["itemId"],
  usedBy: ["/access/reviews"],
});

export const remindReviewers = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.remindReviewers",
  method: "POST",
  path: "/admin/v1/access/reviews/actions/remind",
  layer: "keystone",
  kind: "action",
  summary: "Remind reviewers who haven’t finished: body { team } names one reviewer team, or all when left out.",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/reviews"],
});

export const listRequests = defineEndpoint<ListResponse<AccessRequest>>({
  id: "access.listRequests",
  method: "GET",
  path: "/admin/v1/access/requests",
  layer: "keystone",
  kind: "list",
  summary: "Open staff requests for access, limits or publishing.",
  response: "ListResponse<AccessRequest>",
  usedBy: ["/access/requests"],
});

export const decideRequest = defineEndpoint<ActionResult, RequestDecision, { requestId: string }>({
  id: "access.decideRequest",
  method: "POST",
  path: "/admin/v1/access/requests/{requestId}/decision",
  layer: "keystone",
  kind: "action",
  summary: "Approve or decline a request; the person is told. Approving assistant access adds their group to its audience.",
  response: "ActionResult",
  request: "RequestDecision",
  pathParams: ["requestId"],
  usedBy: ["/access/requests"],
});

export const listServiceAccounts = defineEndpoint<ServiceAccountsView>({
  id: "access.listServiceAccounts",
  method: "GET",
  path: "/admin/v1/access/service-accounts",
  layer: "keystone",
  kind: "list",
  summary: "Non-human identities with their owner, permissions and credential.",
  response: "ServiceAccountsView",
  usedBy: ["/access/service"],
});

export const createServiceAccount = defineEndpoint<ServiceAccount, ServiceAccountCreate>({
  id: "access.createServiceAccount",
  method: "POST",
  path: "/admin/v1/access/service-accounts",
  layer: "keystone",
  kind: "action",
  summary: "Create a service account; its credential is stored in the vault.",
  response: "ServiceAccount",
  request: "ServiceAccountCreate",
  usedBy: ["/access/service"],
});

export const updateServiceAccount = defineEndpoint<ServiceAccount, ServiceAccountUpdate, { accountId: string }>({
  id: "access.updateServiceAccount",
  method: "PATCH",
  path: "/admin/v1/access/service-accounts/{accountId}",
  layer: "keystone",
  kind: "update",
  summary: "Change a service account’s owner, or disable or enable it.",
  response: "ServiceAccount",
  request: "ServiceAccountUpdate",
  pathParams: ["accountId"],
  usedBy: ["/access/service"],
});

export const rotateServiceAccount = defineEndpoint<ServiceAccount, ActionRequest, { accountId: string }>({
  id: "access.rotateServiceAccount",
  method: "POST",
  path: "/admin/v1/access/service-accounts/{accountId}/actions/rotate",
  layer: "keystone",
  kind: "action",
  summary: "Issue a new credential now; the old one keeps working for 24 hours.",
  response: "ServiceAccount",
  request: "ActionRequest",
  pathParams: ["accountId"],
  usedBy: ["/access/service"],
});

export const listSignInConditions = defineEndpoint<SignInConditionsView>({
  id: "access.listSignInConditions",
  method: "GET",
  path: "/admin/v1/access/sign-in-conditions",
  layer: "keystone",
  kind: "list",
  summary: "Conditions on signing in that apply to everyone.",
  response: "SignInConditionsView",
  usedBy: ["/access/signin"],
});

export const createSignInCondition = defineEndpoint<SignInCondition, SignInConditionSave>({
  id: "access.createSignInCondition",
  method: "POST",
  path: "/admin/v1/access/sign-in-conditions",
  layer: "keystone",
  kind: "action",
  summary: "Add a sign-in condition. Recorded in the audit log.",
  response: "SignInCondition",
  request: "SignInConditionSave",
  usedBy: ["/access/signin"],
});

export const updateSignInCondition = defineEndpoint<SignInCondition, SignInConditionSave, { conditionId: string }>({
  id: "access.updateSignInCondition",
  method: "PUT",
  path: "/admin/v1/access/sign-in-conditions/{conditionId}",
  layer: "keystone",
  kind: "update",
  summary: "Change or turn off a sign-in condition. Recorded in the audit log.",
  response: "SignInCondition",
  request: "SignInConditionSave",
  pathParams: ["conditionId"],
  usedBy: ["/access/signin"],
});

export const deleteSignInCondition = defineEndpoint<ActionResult, undefined, { conditionId: string }>({
  id: "access.deleteSignInCondition",
  method: "DELETE",
  path: "/admin/v1/access/sign-in-conditions/{conditionId}",
  layer: "keystone",
  kind: "action",
  summary: "Delete a sign-in condition. Recorded in the audit log.",
  response: "ActionResult",
  pathParams: ["conditionId"],
  usedBy: ["/access/signin"],
});

export const listGroups = defineEndpoint<GroupsView>({
  id: "access.listGroups",
  method: "GET",
  path: "/admin/v1/access/groups",
  layer: "keystone",
  kind: "list",
  summary: "Directory groups with their department, assistants and access template.",
  response: "GroupsView",
  usedBy: ["/access/groups", "/access/departments"],
});

export const getGroup = defineEndpoint<GroupDetail, undefined, { groupId: string }>({
  id: "access.getGroup",
  method: "GET",
  path: "/admin/v1/access/groups/{groupId}",
  layer: "keystone",
  kind: "get",
  summary: "One group: members, the assistants and collections it can use, its features and template.",
  response: "GroupDetail",
  pathParams: ["groupId"],
  usedBy: ["/access/groups", "/access/features", "/access/documents", "/access/templates"],
});

export const createGroup = defineEndpoint<GroupsRow, GroupCreate>({
  id: "access.createGroup",
  method: "POST",
  path: "/admin/v1/access/groups",
  layer: "keystone",
  kind: "action",
  summary: "Create a local group for a team the directory has no group for. Recorded in the audit log.",
  response: "GroupsRow",
  request: "GroupCreate",
  usedBy: ["/access/groups"],
});

export const setGroupMembers = defineEndpoint<GroupsRow, GroupMembers, { groupId: string }>({
  id: "access.setGroupMembers",
  method: "PUT",
  path: "/admin/v1/access/groups/{groupId}/members",
  layer: "keystone",
  kind: "update",
  summary: "Replace the members of a local group. Directory groups are managed in the directory (409).",
  response: "GroupsRow",
  request: "GroupMembers",
  pathParams: ["groupId"],
  usedBy: ["/access/groups"],
});

export const deleteGroup = defineEndpoint<ActionResult, undefined, { groupId: string }>({
  id: "access.deleteGroup",
  method: "DELETE",
  path: "/admin/v1/access/groups/{groupId}",
  layer: "keystone",
  kind: "action",
  summary: "Delete a local group. Members lose what they had only through it. Directory groups cannot be deleted (409).",
  response: "ActionResult",
  pathParams: ["groupId"],
  usedBy: ["/access/groups"],
});

export const updateGroup = defineEndpoint<GroupsRow, GroupUpdate, { groupId: string }>({
  id: "access.updateGroup",
  method: "PATCH",
  path: "/admin/v1/access/groups/{groupId}",
  layer: "keystone",
  kind: "update",
  summary: "Change which assistants a group can use, or its access template. Recorded in the audit log.",
  response: "GroupsRow",
  request: "GroupUpdate",
  pathParams: ["groupId"],
  usedBy: ["/access/groups", "/access/features", "/access/documents"],
});

export const listDepartments = defineEndpoint<DepartmentsView>({
  id: "access.listDepartments",
  method: "GET",
  path: "/admin/v1/access/departments",
  layer: "keystone",
  kind: "list",
  summary: "Departments, the directory groups they are made of, and what their members see.",
  response: "DepartmentsView",
  usedBy: ["/access/departments"],
});

export const createDepartment = defineEndpoint<DepartmentRow, DepartmentCreate>({
  id: "access.createDepartment",
  method: "POST",
  path: "/admin/v1/access/departments",
  layer: "keystone",
  kind: "action",
  summary: "Create a department from a directory group. Recorded in the audit log.",
  response: "DepartmentRow",
  request: "DepartmentCreate",
  usedBy: ["/access/departments"],
});

export const updateDepartment = defineEndpoint<DepartmentRow, DepartmentUpdate, { departmentId: string }>({
  id: "access.updateDepartment",
  method: "PATCH",
  path: "/admin/v1/access/departments/{departmentId}",
  layer: "keystone",
  kind: "update",
  summary: "Change the directory groups a department is made of. Recorded in the audit log.",
  response: "DepartmentRow",
  request: "DepartmentUpdate",
  pathParams: ["departmentId"],
  usedBy: ["/access/departments"],
});

export const syncNow = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.syncNow",
  method: "POST",
  path: "/admin/v1/access/groups/actions/sync-now",
  layer: "keystone",
  kind: "action",
  summary: '"Sync now" on Users & access › Groups.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/groups"],
});

export const getRoles = defineEndpoint<RolesView>({
  id: "access.getRoles",
  method: "GET",
  path: "/admin/v1/access/roles",
  layer: "keystone",
  kind: "get",
  summary: "Admin roles with their permissions, and who holds which role in which scope.",
  response: "RolesView",
  usedBy: ["/access/roles", "/user/:id"],
});

export const assignRole = defineEndpoint<RoleAssignment, RoleAssignmentCreate>({
  id: "access.assignRole",
  method: "POST",
  path: "/admin/v1/access/role-assignments",
  layer: "keystone",
  kind: "action",
  summary: "Give a person an admin role within a scope. 409 if they already hold it there. Recorded in the audit log.",
  response: "RoleAssignment",
  request: "RoleAssignmentCreate",
  usedBy: ["/access/roles", "/user/:id"],
});

export const removeRole = defineEndpoint<ActionResult, undefined, { assignmentId: string }>({
  id: "access.removeRole",
  method: "DELETE",
  path: "/admin/v1/access/role-assignments/{assignmentId}",
  layer: "keystone",
  kind: "action",
  summary: "Take an admin role away at once. Recorded in the audit log.",
  response: "ActionResult",
  pathParams: ["assignmentId"],
  usedBy: ["/access/roles"],
});

export const listTemplates = defineEndpoint<TemplatesView>({
  id: "access.listTemplates",
  method: "GET",
  path: "/admin/v1/access/templates",
  layer: "keystone",
  kind: "list",
  summary: "Access templates: how far up and across the organisation people see, and the groups using each.",
  response: "TemplatesView",
  usedBy: ["/access/templates"],
});

export const createTemplate = defineEndpoint<TemplateRow, TemplateSave>({
  id: "access.createTemplate",
  method: "POST",
  path: "/admin/v1/access/templates",
  layer: "keystone",
  kind: "action",
  summary: "Create an access template and move the chosen groups to it. Recorded in the audit log.",
  response: "TemplateRow",
  request: "TemplateSave",
  usedBy: ["/access/templates"],
});

export const saveTemplate = defineEndpoint<TemplateRow, TemplateSave, { templateId: string }>({
  id: "access.saveTemplate",
  method: "PUT",
  path: "/admin/v1/access/templates/{templateId}",
  layer: "keystone",
  kind: "update",
  summary: "Change an access template, its name or the groups using it. Recorded in the audit log.",
  response: "TemplateRow",
  request: "TemplateSave",
  pathParams: ["templateId"],
  usedBy: ["/access/templates"],
});

export const deleteTemplate = defineEndpoint<ActionResult, TemplateDelete, { templateId: string }>({
  id: "access.deleteTemplate",
  method: "DELETE",
  path: "/admin/v1/access/templates/{templateId}",
  layer: "keystone",
  kind: "action",
  summary: "Delete an access template; groups and collections using it move to another. The last template cannot go (409).",
  response: "ActionResult",
  request: "TemplateDelete",
  pathParams: ["templateId"],
  usedBy: ["/access/templates"],
});

export const getDocumentPermissions = defineEndpoint<DocumentPermissionsView>({
  id: "access.getDocumentPermissions",
  method: "GET",
  path: "/admin/v1/access/document-permissions",
  layer: "vault",
  kind: "get",
  summary: "Which groups can search each collection, by collection and by group.",
  response: "DocumentPermissionsView",
  usedBy: ["/access/documents"],
});

export const updateCollectionAccess = defineEndpoint<CollectionAccess, CollectionAccessUpdate, { collectionId: string }>({
  id: "access.updateCollectionAccess",
  method: "PATCH",
  path: "/admin/v1/access/collections/{collectionId}/access",
  layer: "vault",
  kind: "update",
  summary: "Set who can search a collection: template, all staff, groups and (confidential only) named people. Recorded in the audit log.",
  response: "CollectionAccess",
  request: "CollectionAccessUpdate",
  pathParams: ["collectionId"],
  usedBy: ["/access/documents"],
});

export const syncPermissions = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.syncPermissions",
  method: "POST",
  path: "/admin/v1/access/document-permissions/actions/sync",
  layer: "vault",
  kind: "action",
  summary: "Read each file's own permissions again from its source (SharePoint, file share, e-Office).",
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/documents"],
});

export const getTesterOptions = defineEndpoint<TesterOptions>({
  id: "access.getTesterOptions",
  method: "GET",
  path: "/admin/v1/access/permission-tests/options",
  layer: "keystone",
  kind: "get",
  summary: "People and assistants the permission tester can pick from.",
  response: "TesterOptions",
  usedBy: ["/access/tester"],
});

export const runPermissionTest = defineEndpoint<PermissionTestResult, PermissionTest>({
  id: "access.runPermissionTest",
  method: "POST",
  path: "/admin/v1/access/permission-tests",
  layer: "keystone",
  kind: "action",
  summary: "What a person can search and do with an assistant, and what a test question would get them. Changes nothing.",
  response: "PermissionTestResult",
  request: "PermissionTest",
  usedBy: ["/access/tester"],
});

export const getFeaturePermissions = defineEndpoint<FeaturePermissionsView>({
  id: "access.getFeaturePermissions",
  method: "GET",
  path: "/admin/v1/access/feature-permissions",
  layer: "keystone",
  kind: "get",
  summary: "Which features and models each directory group can use, on top of the all-staff default.",
  response: "FeaturePermissionsView",
  usedBy: ["/access/features"],
});

export const updateFeaturePermissions = defineEndpoint<FeaturePermissionsView, FeaturePermissionsUpdate>({
  id: "access.updateFeaturePermissions",
  method: "PATCH",
  path: "/admin/v1/access/feature-permissions",
  layer: "keystone",
  kind: "update",
  summary: "Save ticks changed in the feature and model matrix. Recorded in the audit log.",
  response: "FeaturePermissionsView",
  request: "FeaturePermissionsUpdate",
  usedBy: ["/access/features"],
});

export const getEffectiveAccess = defineEndpoint<EffectiveAccess, undefined, { userId: string }>({
  id: "access.getEffectiveAccess",
  method: "GET",
  path: "/admin/v1/users/{userId}/effective-access",
  layer: "keystone",
  kind: "get",
  summary: "Everything a person can use right now (assistants, features, models, collections, roles) and why.",
  response: "EffectiveAccess",
  pathParams: ["userId"],
  usedBy: ["/access/features", "/access/tester", "/user/:id/access"],
});

export const getVendorsSummary = defineEndpoint<VendorsSummary>({
  id: "access.getVendorsSummary",
  method: "GET",
  path: "/admin/v1/access/vendors/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Vendors & partners.",
  response: "VendorsSummary",
  mock: "access/vendors.summary.json",
  usedBy: ["/access/vendors"],
});

export const listVendors = defineEndpoint<ListResponse<VendorsRow>>({
  id: "access.listVendors",
  method: "GET",
  path: "/admin/v1/access/vendors",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Vendors & partners" table on Users & access › Vendors & partners.',
  response: "ListResponse<VendorsRow>",
  mock: "access/vendors.list.json",
  usedBy: ["/access/vendors"],
});

export const activity = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.activity",
  method: "POST",
  path: "/admin/v1/access/vendors/actions/activity",
  layer: "keystone",
  kind: "action",
  summary: '"Activity" on Users & access › Vendors & partners.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/vendors"],
});

export const addOrganisation = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.addOrganisation",
  method: "POST",
  path: "/admin/v1/access/vendors/actions/add-organisation",
  layer: "keystone",
  kind: "action",
  summary: '"Add organisation" on Users & access › Vendors & partners.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/vendors"],
});

export const getConsumersSummary = defineEndpoint<ConsumersSummary>({
  id: "access.getConsumersSummary",
  method: "GET",
  path: "/admin/v1/access/consumers/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Consumer channels.",
  response: "ConsumersSummary",
  mock: "access/consumers.summary.json",
  usedBy: ["/access/consumers"],
});

export const updateConsumersSettings = defineEndpoint<ConsumersSettings, Partial<ConsumersSettings>>({
  id: "access.updateConsumersSettings",
  method: "PATCH",
  path: "/admin/v1/access/consumers/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Users & access › Consumer channels. Send only the fields that changed.",
  response: "ConsumersSettings",
  request: "Partial<ConsumersSettings>",
  mock: "access/consumers.summary.json",
  usedBy: ["/access/consumers"],
});

export const activity2 = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.activity2",
  method: "POST",
  path: "/admin/v1/access/consumers/actions/activity",
  layer: "keystone",
  kind: "action",
  summary: '"Activity" on Users & access › Consumer channels.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/consumers"],
});

export const settings = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.settings",
  method: "POST",
  path: "/admin/v1/access/consumers/actions/settings",
  layer: "keystone",
  kind: "action",
  summary: '"Settings" on Users & access › Consumer channels.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/consumers"],
});

export const getExternalSummary = defineEndpoint<ExternalSummary>({
  id: "access.getExternalSummary",
  method: "GET",
  path: "/admin/v1/access/external/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › External activity.",
  response: "ExternalSummary",
  mock: "access/external.summary.json",
  usedBy: ["/access/external"],
});

export const listFlagged = defineEndpoint<ListResponse<FlaggedRow>>({
  id: "access.listFlagged",
  method: "GET",
  path: "/admin/v1/access/external/flagged",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Flagged" table on Users & access › External activity.',
  response: "ListResponse<FlaggedRow>",
  mock: "access/external.flagged.json",
  usedBy: ["/access/external"],
});

export const listVendorActivity = defineEndpoint<ListResponse<VendorActivityRow>>({
  id: "access.listVendorActivity",
  method: "GET",
  path: "/admin/v1/access/external/vendor-activity",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Vendor activity" table on Users & access › External activity.',
  response: "ListResponse<VendorActivityRow>",
  mock: "access/external.vendor-activity.json",
  usedBy: ["/access/external"],
});

export const exportAction = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.exportAction",
  method: "POST",
  path: "/admin/v1/access/external/actions/export",
  layer: "keystone",
  kind: "action",
  summary: '"Export" on Users & access › External activity.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/external"],
});

export const viewFlagged = defineEndpoint<ActionResult, ActionRequest, { id: string }>({
  id: "access.viewFlagged",
  method: "POST",
  path: "/admin/v1/access/external/flagged/{id}/actions/view",
  layer: "keystone",
  kind: "action",
  summary: '"View" on Users & access › External activity (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["id"],
  usedBy: ["/access/external"],
});

export const closeFlagged = defineEndpoint<ActionResult, ActionRequest, { id: string }>({
  id: "access.closeFlagged",
  method: "POST",
  path: "/admin/v1/access/external/flagged/{id}/actions/close",
  layer: "keystone",
  kind: "action",
  summary: '"Close" on Users & access › External activity (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["id"],
  usedBy: ["/access/external"],
});

export const getSessionsSummary = defineEndpoint<SessionsSummary>({
  id: "access.getSessionsSummary",
  method: "GET",
  path: "/admin/v1/access/sessions/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Sessions & devices.",
  response: "SessionsSummary",
  mock: "access/sessions.summary.json",
  usedBy: ["/access/sessions"],
});

export const listSessions = defineEndpoint<ListResponse<SessionsRow>>({
  id: "access.listSessions",
  method: "GET",
  path: "/admin/v1/access/sessions",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Sessions & devices" table on Users & access › Sessions & devices.',
  response: "ListResponse<SessionsRow>",
  mock: "access/sessions.list.json",
  usedBy: ["/access/sessions"],
});

export const endHighRiskSessions = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.endHighRiskSessions",
  method: "POST",
  path: "/admin/v1/access/sessions/actions/end-high-risk-sessions",
  layer: "keystone",
  kind: "action",
  summary: '"End high-risk sessions" on Users & access › Sessions & devices.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/sessions"],
});

export const endSession = defineEndpoint<ActionResult, ActionRequest, { id: string }>({
  id: "access.endSession",
  method: "POST",
  path: "/admin/v1/access/sessions/{id}/actions/end",
  layer: "keystone",
  kind: "action",
  summary: '"End" on Users & access › Sessions & devices (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["id"],
  usedBy: ["/access/sessions"],
});

export const getDirectorySummary = defineEndpoint<DirectorySummary>({
  id: "access.getDirectorySummary",
  method: "GET",
  path: "/admin/v1/access/directory/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Directory & SSO.",
  response: "DirectorySummary",
  mock: "access/directory.summary.json",
  usedBy: ["/access/directory"],
});

export const updateDirectorySettings = defineEndpoint<DirectorySettings, Partial<DirectorySettings>>({
  id: "access.updateDirectorySettings",
  method: "PATCH",
  path: "/admin/v1/access/directory/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Users & access › Directory & SSO. Send only the fields that changed.",
  response: "DirectorySettings",
  request: "Partial<DirectorySettings>",
  mock: "access/directory.summary.json",
  usedBy: ["/access/directory"],
});

export const listAttributeMapping = defineEndpoint<ListResponse<AttributeMappingRow>>({
  id: "access.listAttributeMapping",
  method: "GET",
  path: "/admin/v1/access/directory/attribute-mapping",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "Attribute mapping" table on Users & access › Directory & SSO.',
  response: "ListResponse<AttributeMappingRow>",
  mock: "access/directory.attribute-mapping.json",
  usedBy: ["/access/directory"],
});

export const testSign = defineEndpoint<ActionResult, ActionRequest>({
  id: "access.testSign",
  method: "POST",
  path: "/admin/v1/access/directory/actions/test-sign",
  layer: "keystone",
  kind: "action",
  summary: '"Test sign-in" on Users & access › Directory & SSO.',
  response: "ActionResult",
  request: "ActionRequest",
  usedBy: ["/access/directory"],
});

export const getSigninSummary = defineEndpoint<SigninSummary>({
  id: "access.getSigninSummary",
  method: "GET",
  path: "/admin/v1/access/signin/summary",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Users & access › Sign-in policies.",
  response: "SigninSummary",
  mock: "access/signin.summary.json",
  usedBy: ["/access/signin"],
});

export const updateSigninSettings = defineEndpoint<SigninSettings, Partial<SigninSettings>>({
  id: "access.updateSigninSettings",
  method: "PATCH",
  path: "/admin/v1/access/signin/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Users & access › Sign-in policies. Send only the fields that changed.",
  response: "SigninSettings",
  request: "Partial<SigninSettings>",
  mock: "access/signin.summary.json",
  usedBy: ["/access/signin"],
});

export const getUserOverview = defineEndpoint<UserOverviewView, undefined, { userId: string }>({
  id: "access.getUserOverview",
  method: "GET",
  path: "/admin/v1/users/{userId}",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on User › overview.",
  response: "UserOverviewView",
  pathParams: ["userId"],
  mock: "access/user-overview.summary.json",
  usedBy: ["/user/:id"],
});

export const updateUserSettings = defineEndpoint<
  UserOverviewSettings,
  Partial<UserOverviewSettings>,
  { userId: string }
>({
  id: "access.updateUserSettings",
  method: "PATCH",
  path: "/admin/v1/users/{userId}/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on User › overview. Send only the fields that changed.",
  response: "UserOverviewSettings",
  request: "Partial<UserOverviewSettings>",
  pathParams: ["userId"],
  mock: "access/user-overview.summary.json",
  usedBy: ["/user/:id"],
});

export const signOutEverywhere = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.signOutEverywhere",
  method: "POST",
  path: "/admin/v1/users/{userId}/actions/sign-out-everywhere",
  layer: "keystone",
  kind: "action",
  summary: '"Sign out everywhere" on User › overview.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id"],
});

export const suspend = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.suspend",
  method: "POST",
  path: "/admin/v1/users/{userId}/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on User › overview.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id"],
});

export const getVendorOverview = defineEndpoint<VendorOverviewView, undefined, { vendorId: string }>({
  id: "access.getVendorOverview",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Vendor › overview.",
  response: "VendorOverviewView",
  pathParams: ["vendorId"],
  mock: "access/vendor-overview.summary.json",
  usedBy: ["/vendor/:id"],
});

export const listVendorOverview = defineEndpoint<ListResponse<VendorOverviewRow>, undefined, { vendorId: string }>({
  id: "access.listVendorOverview",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/overview",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "vendor-overview" table on Vendor › overview.',
  response: "ListResponse<VendorOverviewRow>",
  pathParams: ["vendorId"],
  mock: "access/vendor-overview.overview.json",
  usedBy: ["/vendor/:id"],
});

export const invitePeople = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.invitePeople",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/actions/invite-people",
  layer: "keystone",
  kind: "action",
  summary: '"Invite people" on Vendor › overview.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id"],
});

export const suspendOverview = defineEndpoint<ActionResult, ActionRequest, { vendorId: string; id: string }>({
  id: "access.suspendOverview",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/overview/{id}/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on Vendor › overview (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId", "id"],
  usedBy: ["/vendor/:id"],
});

export const reactivateOverview = defineEndpoint<ActionResult, ActionRequest, { vendorId: string; id: string }>({
  id: "access.reactivateOverview",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/overview/{id}/actions/reactivate",
  layer: "keystone",
  kind: "action",
  summary: '"Reactivate" on Vendor › overview (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId", "id"],
  usedBy: ["/vendor/:id"],
});

export const getUserAccess = defineEndpoint<UserAccessView, undefined, { userId: string }>({
  id: "access.getUserAccess",
  method: "GET",
  path: "/admin/v1/users/{userId}/access",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on User › access.",
  response: "UserAccessView",
  pathParams: ["userId"],
  mock: "access/user-access.summary.json",
  usedBy: ["/user/:id/access"],
});

export const listUserAccess = defineEndpoint<ListResponse<UserAccessRow>, undefined, { userId: string }>({
  id: "access.listUserAccess",
  method: "GET",
  path: "/admin/v1/users/{userId}/access/access",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "user-access" table on User › access.',
  response: "ListResponse<UserAccessRow>",
  pathParams: ["userId"],
  mock: "access/user-access.access.json",
  usedBy: ["/user/:id/access"],
});

export const signOutEverywhere2 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.signOutEverywhere2",
  method: "POST",
  path: "/admin/v1/users/{userId}/access/actions/sign-out-everywhere",
  layer: "keystone",
  kind: "action",
  summary: '"Sign out everywhere" on User › access.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/access"],
});

export const suspend2 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.suspend2",
  method: "POST",
  path: "/admin/v1/users/{userId}/access/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on User › access.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/access"],
});

export const getUserSignin = defineEndpoint<UserSigninView, undefined, { userId: string }>({
  id: "access.getUserSignin",
  method: "GET",
  path: "/admin/v1/users/{userId}/signin",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on User › signin.",
  response: "UserSigninView",
  pathParams: ["userId"],
  mock: "access/user-signin.summary.json",
  usedBy: ["/user/:id/signin"],
});

export const signOutEverywhere3 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.signOutEverywhere3",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/sign-out-everywhere",
  layer: "keystone",
  kind: "action",
  summary: '"Sign out everywhere" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const suspend3 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.suspend3",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const extendAccount = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.extendAccount",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/extend-account",
  layer: "keystone",
  kind: "action",
  summary: '"Extend account" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const sendPasswordReset = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.sendPasswordReset",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/send-password-reset",
  layer: "keystone",
  kind: "action",
  summary: '"Send password reset" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const resetSecondFactor = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.resetSecondFactor",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/reset-second-factor",
  layer: "keystone",
  kind: "action",
  summary: '"Reset second factor" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const resendActivation = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.resendActivation",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/resend-activation",
  layer: "keystone",
  kind: "action",
  summary: '"Resend activation" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const end = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.end",
  method: "POST",
  path: "/admin/v1/users/{userId}/signin/actions/end",
  layer: "keystone",
  kind: "action",
  summary: '"End" on User › signin.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/signin"],
});

export const getUserActivity = defineEndpoint<UserActivityView, undefined, { userId: string }>({
  id: "access.getUserActivity",
  method: "GET",
  path: "/admin/v1/users/{userId}/activity",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on User › activity.",
  response: "UserActivityView",
  pathParams: ["userId"],
  mock: "access/user-activity.summary.json",
  usedBy: ["/user/:id/activity"],
});

export const listUserActivity = defineEndpoint<ListResponse<UserActivityRow>, undefined, { userId: string }>({
  id: "access.listUserActivity",
  method: "GET",
  path: "/admin/v1/users/{userId}/activity/activity",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "user-activity" table on User › activity.',
  response: "ListResponse<UserActivityRow>",
  pathParams: ["userId"],
  mock: "access/user-activity.activity.json",
  usedBy: ["/user/:id/activity"],
});

export const signOutEverywhere4 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.signOutEverywhere4",
  method: "POST",
  path: "/admin/v1/users/{userId}/activity/actions/sign-out-everywhere",
  layer: "keystone",
  kind: "action",
  summary: '"Sign out everywhere" on User › activity.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/activity"],
});

export const suspend4 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.suspend4",
  method: "POST",
  path: "/admin/v1/users/{userId}/activity/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on User › activity.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/activity"],
});

export const extendAccount2 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.extendAccount2",
  method: "POST",
  path: "/admin/v1/users/{userId}/activity/actions/extend-account",
  layer: "keystone",
  kind: "action",
  summary: '"Extend account" on User › activity.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/activity"],
});

export const getUserHistory = defineEndpoint<UserHistoryView, undefined, { userId: string }>({
  id: "access.getUserHistory",
  method: "GET",
  path: "/admin/v1/users/{userId}/history",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on User › history.",
  response: "UserHistoryView",
  pathParams: ["userId"],
  mock: "access/user-history.summary.json",
  usedBy: ["/user/:id/history"],
});

export const listUserHistory = defineEndpoint<ListResponse<UserHistoryRow>, undefined, { userId: string }>({
  id: "access.listUserHistory",
  method: "GET",
  path: "/admin/v1/users/{userId}/history/history",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "user-history" table on User › history.',
  response: "ListResponse<UserHistoryRow>",
  pathParams: ["userId"],
  mock: "access/user-history.history.json",
  usedBy: ["/user/:id/history"],
});

export const signOutEverywhere5 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.signOutEverywhere5",
  method: "POST",
  path: "/admin/v1/users/{userId}/history/actions/sign-out-everywhere",
  layer: "keystone",
  kind: "action",
  summary: '"Sign out everywhere" on User › history.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/history"],
});

export const suspend5 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.suspend5",
  method: "POST",
  path: "/admin/v1/users/{userId}/history/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on User › history.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/history"],
});

export const extendAccount3 = defineEndpoint<ActionResult, ActionRequest, { userId: string }>({
  id: "access.extendAccount3",
  method: "POST",
  path: "/admin/v1/users/{userId}/history/actions/extend-account",
  layer: "keystone",
  kind: "action",
  summary: '"Extend account" on User › history.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["userId"],
  usedBy: ["/user/:id/history"],
});

export const getVendorPeople = defineEndpoint<VendorPeopleView, undefined, { vendorId: string }>({
  id: "access.getVendorPeople",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/people",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Vendor › people.",
  response: "VendorPeopleView",
  pathParams: ["vendorId"],
  mock: "access/vendor-people.summary.json",
  usedBy: ["/vendor/:id/people"],
});

export const listVendorPeople = defineEndpoint<ListResponse<VendorPeopleRow>, undefined, { vendorId: string }>({
  id: "access.listVendorPeople",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/people/people",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "vendor-people" table on Vendor › people.',
  response: "ListResponse<VendorPeopleRow>",
  pathParams: ["vendorId"],
  mock: "access/vendor-people.people.json",
  usedBy: ["/vendor/:id/people"],
});

export const invitePeople2 = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.invitePeople2",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/people/actions/invite-people",
  layer: "keystone",
  kind: "action",
  summary: '"Invite people" on Vendor › people.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/people"],
});

export const suspendPeople = defineEndpoint<ActionResult, ActionRequest, { vendorId: string; id: string }>({
  id: "access.suspendPeople",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/people/people/{id}/actions/suspend",
  layer: "keystone",
  kind: "action",
  summary: '"Suspend" on Vendor › people (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId", "id"],
  usedBy: ["/vendor/:id/people"],
});

export const reactivatePeople = defineEndpoint<ActionResult, ActionRequest, { vendorId: string; id: string }>({
  id: "access.reactivatePeople",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/people/people/{id}/actions/reactivate",
  layer: "keystone",
  kind: "action",
  summary: '"Reactivate" on Vendor › people (one row).',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId", "id"],
  usedBy: ["/vendor/:id/people"],
});

export const getVendorAccess = defineEndpoint<VendorAccessView, undefined, { vendorId: string }>({
  id: "access.getVendorAccess",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/access",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Vendor › access.",
  response: "VendorAccessView",
  pathParams: ["vendorId"],
  mock: "access/vendor-access.summary.json",
  usedBy: ["/vendor/:id/access"],
});

export const updateVendorSettings = defineEndpoint<
  VendorAccessSettings,
  Partial<VendorAccessSettings>,
  { vendorId: string }
>({
  id: "access.updateVendorSettings",
  method: "PATCH",
  path: "/admin/v1/vendors/{vendorId}/access/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Vendor › access. Send only the fields that changed.",
  response: "VendorAccessSettings",
  request: "Partial<VendorAccessSettings>",
  pathParams: ["vendorId"],
  mock: "access/vendor-access.summary.json",
  usedBy: ["/vendor/:id/access"],
});

export const invitePeople3 = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.invitePeople3",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/access/actions/invite-people",
  layer: "keystone",
  kind: "action",
  summary: '"Invite people" on Vendor › access.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/access"],
});

export const shareSomethingElse = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.shareSomethingElse",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/access/actions/share-something-else",
  layer: "keystone",
  kind: "action",
  summary: '"Share something else" on Vendor › access.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/access"],
});

export const getVendorActivity = defineEndpoint<VendorActivityView, undefined, { vendorId: string }>({
  id: "access.getVendorActivity",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/activity",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Vendor › activity.",
  response: "VendorActivityView",
  pathParams: ["vendorId"],
  mock: "access/vendor-activity.summary.json",
  usedBy: ["/vendor/:id/activity"],
});

export const listVendorActivity2 = defineEndpoint<ListResponse<VendorActivityRow2>, undefined, { vendorId: string }>({
  id: "access.listVendorActivity2",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/activity/activity",
  layer: "keystone",
  kind: "list",
  summary: 'Rows of the "vendor-activity" table on Vendor › activity.',
  response: "ListResponse<VendorActivityRow2>",
  pathParams: ["vendorId"],
  mock: "access/vendor-activity.activity.json",
  usedBy: ["/vendor/:id/activity"],
});

export const invitePeople4 = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.invitePeople4",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/activity/actions/invite-people",
  layer: "keystone",
  kind: "action",
  summary: '"Invite people" on Vendor › activity.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/activity"],
});

export const getVendorSettings = defineEndpoint<VendorSettingsView, undefined, { vendorId: string }>({
  id: "access.getVendorSettings",
  method: "GET",
  path: "/admin/v1/vendors/{vendorId}/settings",
  layer: "keystone",
  kind: "get",
  summary: "Figures, charts, lists and settings shown on Vendor › settings.",
  response: "VendorSettingsView",
  pathParams: ["vendorId"],
  mock: "access/vendor-settings.summary.json",
  usedBy: ["/vendor/:id/settings"],
});

export const updateVendorSettings2 = defineEndpoint<
  VendorSettingsSettings,
  Partial<VendorSettingsSettings>,
  { vendorId: string }
>({
  id: "access.updateVendorSettings2",
  method: "PATCH",
  path: "/admin/v1/vendors/{vendorId}/settings/settings",
  layer: "keystone",
  kind: "update",
  summary: "Change one or more settings on Vendor › settings. Send only the fields that changed.",
  response: "VendorSettingsSettings",
  request: "Partial<VendorSettingsSettings>",
  pathParams: ["vendorId"],
  mock: "access/vendor-settings.summary.json",
  usedBy: ["/vendor/:id/settings"],
});

export const invitePeople5 = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.invitePeople5",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/settings/actions/invite-people",
  layer: "keystone",
  kind: "action",
  summary: '"Invite people" on Vendor › settings.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/settings"],
});

export const endAccess = defineEndpoint<ActionResult, ActionRequest, { vendorId: string }>({
  id: "access.endAccess",
  method: "POST",
  path: "/admin/v1/vendors/{vendorId}/settings/actions/end-access",
  layer: "keystone",
  kind: "action",
  summary: '"End access" on Vendor › settings.',
  response: "ActionResult",
  request: "ActionRequest",
  pathParams: ["vendorId"],
  usedBy: ["/vendor/:id/settings"],
});
