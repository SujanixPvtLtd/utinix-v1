// Generated from the utinix-admin mockup, then owned by hand. Names and numbers are illustrative.
// Request and response shapes for the Users & access endpoints (layer: keystone).
import type { BreakdownItem, KeyValue, ListItem, ListResponse, Stat } from "./common";

/** A directory group: which department it belongs to and which assistants its members can use. */
export interface GroupsRow {
  id: string;
  /** Group name as it comes from the directory (or as typed, for a local group). */
  group: string;
  /** Department the group belongs to; null when it belongs to none and sees every department read-only. */
  department: string | null;
  /** Entra ID, Active Directory or Utinix (local). */
  source: string;
  members: number;
  /** Office level the group's members work at. */
  scope: string;
  /** Names of the assistants rolled out to this group. */
  assistants: string[];
  /** Set instead of assistants for groups with a fixed purpose, such as auditors. */
  note?: string;
  /** Access template applied to the group. */
  template: string;
}

/** A person as offered in pickers. */
export interface PersonChoice {
  id: string;
  name: string;
  department: string;
  office: string;
}

/** One assistant as listed for choosing in a group's or department's settings. */
export interface AssistantChoice {
  id: string;
  name: string;
  department: string;
  status: string;
}

/** Users & access › Groups: the groups, plus what the new-group dialog offers. */
export interface GroupsView extends ListResponse<GroupsRow> {
  assistants: AssistantChoice[];
  templates: string[];
  departments: string[];
  people: PersonChoice[];
}

/** Everything the group panel shows and edits. */
export interface GroupDetail extends GroupsRow {
  /** True for a group made in Utinix, whose members are managed here. */
  local: boolean;
  /** Date a local group's members are removed, if set. */
  ends: string | null;
  /** Department name, or "Cross-department". */
  departmentLabel: string;
  /** Members known to the console (a sample of a directory group). */
  people: PersonChoice[];
  assistantChoices: (AssistantChoice & { on: boolean })[];
  collections: { name: string; on: boolean; allStaff: boolean; confidential: boolean }[];
  features: { on: number; total: number; added: string[] };
  templates: string[];
  /** For the members editor of a local group: everyone, with whether they are in it. */
  everyone: (PersonChoice & { member: boolean })[];
}

/** Body of PATCH /admin/v1/access/groups/{groupId}. Lists replace what is there. */
export interface GroupUpdate {
  /** Ids of the assistants the group can use. */
  assistants?: string[];
  /** Names of the collections the group can search (all-staff collections are left as they are). */
  collections?: string[];
  template?: string;
}

/** Body of POST /admin/v1/access/groups: a local group, for a team the directory has no group for. */
export interface GroupCreate {
  name: string;
  /** Department, or null for cross-department (sees every department read-only). */
  department: string | null;
  template: string;
  /** ISO date members are removed automatically, or null. */
  ends: string | null;
  members: string[];
  assistants: string[];
}

/** Body of PUT /admin/v1/access/groups/{groupId}/members (local groups only). */
export interface GroupMembers {
  members: string[];
}

/** One feature or model and who has it: all staff by default, plus groups that add it. */
export interface PermissionRow {
  name: string;
  allStaff: boolean;
  /** Group name → allowed. A group column only adds to the all-staff default. */
  groups: Record<string, boolean>;
}

/** A directory group as a column of the permission matrix. */
export interface GroupColumn {
  id: string;
  name: string;
  /** Department name, or "Cross-department". */
  department: string;
  members: number;
}

/** Users & access › Feature permissions: features and models by group, arranged by department. */
export interface FeaturePermissionsView {
  features: PermissionRow[];
  models: PermissionRow[];
  /** In department order. */
  groups: GroupColumn[];
  people: PersonChoice[];
}

/** One tick changed in the matrix. `group` null means the all-staff default. */
export interface PermissionChange {
  kind: "feature" | "model";
  name: string;
  group: string | null;
  on: boolean;
}

/** Body of PATCH /admin/v1/access/feature-permissions. */
export interface FeaturePermissionsUpdate {
  changes: PermissionChange[];
}

/** Something a person can or cannot use, and the groups or rules that give it. */
export interface AccessGrant {
  name: string;
  on: boolean;
  /** e.g. "All staff (default)", a group name, "Named on the collection". */
  via: string[];
}

/** Everything one person can use right now, and why. */
export interface EffectiveAccess {
  userId: string;
  name: string;
  groups: string[];
  templates: string[];
  assistants: { id: string; name: string; via: string[] }[];
  features: AccessGrant[];
  models: AccessGrant[];
  collections: (AccessGrant & { confidential: boolean })[];
  roles: { role: string; scope: string; expires: string }[];
}

/** Who can search a collection. */
export interface CollectionAccess {
  id: string;
  name: string;
  /** Owning department. */
  owner: string;
  documents: number;
  allStaff: boolean;
  groups: string[];
  /** User ids named on a confidential collection. */
  named: string[];
  /** Departments of the groups, for the summary line. */
  departments: string[];
  people: number;
  template: string;
  confidential: boolean;
  /** Source whose own file permissions also apply (SharePoint, file share, e-Office). */
  rulesFrom: string;
  lastSync: string;
}

/** Users & access › Document permissions. */
export interface DocumentPermissionsView {
  collections: CollectionAccess[];
  groups: (GroupColumn & { canSearch: string[]; template: string })[];
  templates: string[];
  people: PersonChoice[];
  stats: { documentsWithRules: number; lastSync: string; leaks: number; confidential: number };
}

/** Body of PATCH /admin/v1/access/collections/{collectionId}/access. */
export interface CollectionAccessUpdate {
  template: string;
  /** Ignored (false) for a confidential template. */
  allStaff: boolean;
  groups: string[];
  /** Only kept for a confidential template. */
  named: string[];
}

/** An admin role and the permissions it carries. */
export interface AdminRole {
  name: string;
  description: string;
  people: number;
  /** One flag per entry of RolesView.permissions. */
  grants: boolean[];
}

/** Someone holding an admin role within a scope. */
export interface RoleAssignment {
  id: string;
  userId: string;
  name: string;
  role: string;
  scope: string;
  expires: string;
}

/** Users & access › Admin roles. */
export interface RolesView {
  roles: AdminRole[];
  permissions: string[];
  assignments: RoleAssignment[];
  /** "Whole organisation", "Department: …", "Assistant: …". */
  scopes: string[];
  people: PersonChoice[];
}

/** Body of POST /admin/v1/access/role-assignments. */
export interface RoleAssignmentCreate {
  userId: string;
  role: string;
  scope: string;
  /** Expires after 90 days unless renewed. */
  expires: boolean;
}

/** The rules behind an access template. */
export interface TemplateDefinition {
  up: string;
  across: string;
  /** For across = "Chosen departments". */
  depts: string[];
  conf: string;
  match: string;
  /** Apps: web workspace, mobile app, Microsoft Teams. */
  ch: string[];
  agents: string;
  share: boolean;
  dl: boolean;
  /** For local accounts only. */
  local: boolean;
}

export interface TemplateRow {
  id: string;
  name: string;
  description: string;
  scope: string;
  definition: TemplateDefinition;
  groups: GroupColumn[];
  collections: string[];
  localAccounts: PersonChoice[];
}

/** Users & access › Access templates, with what the editor offers. */
export interface TemplatesView extends ListResponse<TemplateRow> {
  options: { up: string[]; across: string[]; conf: string[]; match: string[]; channels: string[]; agents: string[] };
  departments: string[];
  /** Every group with the template it uses, by department. */
  groupsByDepartment: { department: string; groups: { name: string; template: string }[] }[];
}

/** Body of POST /admin/v1/access/templates and PUT /admin/v1/access/templates/{templateId}. */
export interface TemplateSave {
  name: string;
  description: string;
  definition: TemplateDefinition;
  /** Groups to use this template; any others using it move to another template. */
  groups: string[];
}

/** Body of DELETE /admin/v1/access/templates/{templateId}. */
export interface TemplateDelete {
  /** Template that groups and collections using this one move to. */
  moveTo: string | null;
}

/** What the permission tester can pick from. */
export interface TesterOptions {
  people: PersonChoice[];
  assistants: AssistantChoice[];
}

/** Body of POST /admin/v1/access/permission-tests. */
export interface PermissionTest {
  userId: string;
  assistantId: string;
  question: string;
}

/** What a person would get from an assistant, and why. */
export interface PermissionTestResult {
  userId: string;
  userName: string;
  assistantId: string;
  assistantName: string;
  blocked: boolean;
  /** Groups that give the person the assistant; empty when they cannot use it. */
  canUseVia: string[];
  groups: string[];
  /** The assistant's audience, when the person is not in it. */
  audience: string[];
  collections: (AccessGrant & { confidential: boolean })[];
  tools: { name: string; kind: string }[];
  features: { on: number; total: number };
  models: string[];
  /** Outcome for the test question: cannot open, only confidential matches, or answered from the searchable collections. */
  question: { text: string; outcome: "cannot_open" | "confidential_only" | "answered"; searchable: number } | null;
}

/** A scheduled or running access review. */
export interface AccessReview {
  id: string;
  name: string;
  status: string;
  window: string;
  progress: number;
  reviewers: number;
  outcome: string;
  /** Set when the review was scheduled here: what it covers. */
  covers: string[] | null;
  departments: string[] | null;
  reviewedBy: string | null;
  removeUnconfirmed: boolean | null;
  repeats: boolean | null;
}

/** One grant waiting on (or decided in) the current review. */
export interface ReviewItem {
  id: string;
  userId: string;
  name: string;
  grant: string;
  via: string;
  reviewer: string;
  decision: "Pending" | "Kept" | "Removed";
}

/** Users & access › Access reviews. */
export interface ReviewsView {
  reviews: AccessReview[];
  items: ReviewItem[];
  /** Reviewer teams that have not finished the current review. */
  waiting: { team: string; pending: number; lead: string }[];
  options: { covers: string[]; reviewedBy: string[]; reminders: string[]; departments: string[] };
}

/** Body of POST /admin/v1/access/reviews. */
export interface ReviewCreate {
  name: string;
  reviewedBy: string;
  covers: string[];
  /** Empty means all departments. */
  departments: string[];
  starts: string;
  ends: string;
  reminders: string;
  removeUnconfirmed: boolean;
  repeats: boolean;
}

/** Body of PUT /admin/v1/access/reviews/items/{itemId}/decision. */
export interface ReviewDecision {
  decision: ReviewItem["decision"];
}

/** Leave cover or additional charge: one officer acts for another. */
export interface Delegation {
  id: string;
  from: string;
  fromUnit: string;
  to: string;
  what: string;
  when: string;
  why: string;
  status: string;
}

/** Users & access › Delegations, with who and what can be delegated. */
export interface DelegationsView extends ListResponse<Delegation> {
  people: PersonChoice[];
  assistants: string[];
  scopes: string[];
}

/** Body of POST /admin/v1/access/delegations. */
export interface DelegationCreate {
  fromId: string;
  toId: string;
  what: string;
  /** For what = "Chosen assistants". */
  assistants: string[];
  starts: string;
  /** Empty for an open-ended additional charge. */
  ends: string;
  reason: string;
}

/** When joiners, movers and leavers gain and lose access. */
export interface LifecycleRules {
  joiner: string;
  mover: string;
  leaver: string;
  local: string;
  /** Days before leaving that a handover is asked for. */
  hand: number;
  /** Days before an account ends that its sponsor is warned. */
  warn: number;
  /** Days unused before an account is suspended. */
  unused: number;
}

export interface LifecycleEvent {
  id: string;
  kind: string;
  person: string;
  change: string;
  date: string;
  action: string;
  status: string;
  /** Things the person owns that need a new owner. */
  owns: { name: string; kind: string }[];
}

/** Users & access › Joiners, movers and leavers. */
export interface LifecycleView extends ListResponse<LifecycleEvent> {
  stats: Stat[];
  rules: LifecycleRules;
  options: { joiner: string[]; mover: string[]; leaver: string[]; local: string[] };
  people: PersonChoice[];
}

/** Body of POST /admin/v1/access/lifecycle/{eventId}/handover: new owner per item. */
export interface Handover {
  owners: Record<string, string>;
}

export interface ServiceAccount {
  id: string;
  name: string;
  usedBy: string;
  ownerId: string;
  owner: string;
  canDo: string;
  credential: string;
  rotateBy: string;
  lastUsed: string;
  enabled: boolean;
}

/** Users & access › Service accounts. */
export interface ServiceAccountsView extends ListResponse<ServiceAccount> {
  owners: PersonChoice[];
  credentials: string[];
  /** Tools a service account can be allowed. */
  tools: { name: string; system: string; kind: string }[];
}

/** Body of POST /admin/v1/access/service-accounts. */
export interface ServiceAccountCreate {
  name: string;
  usedBy: string;
  ownerId: string;
  credential: string;
  canDo: string[];
}

/** Body of PATCH /admin/v1/access/service-accounts/{accountId}. */
export interface ServiceAccountUpdate {
  ownerId?: string;
  enabled?: boolean;
}

/** A condition on signing in: who, where, and the rule. */
export interface SignInCondition {
  id: string;
  who: string;
  where: string;
  /** Rules joined with " · ". */
  rule: string;
  on: boolean;
}

/** The conditions table on Sign-in policies, with what the editor offers. */
export interface SignInConditionsView extends ListResponse<SignInCondition> {
  who: string[];
  where: string[];
  rules: string[];
}

/** Body of POST and PUT on /admin/v1/access/sign-in-conditions. */
export interface SignInConditionSave {
  who: string;
  where: string;
  /** Omit on PUT to keep the rule as it is (when only turning it on or off). */
  rules?: string[];
  on: boolean;
}

/** A staff request for access, limits or publishing. */
export interface AccessRequest {
  id: string;
  userId: string;
  name: string;
  department: string;
  kind: string;
  detail: string;
  when: string;
}

/** Body of POST /admin/v1/access/requests/{requestId}/decision. */
export interface RequestDecision {
  decision: "approve" | "decline";
}

/** A person in the users list. */
export interface UserRow {
  id: string;
  name: string;
  email: string;
  department: string;
  office: string;
  grade: string;
  source: "Directory" | "Local";
  /** Local accounts: when the account ends. */
  expires: string | null;
  role: string;
  lastActive: string;
  status: string;
  mfa: boolean;
  groups: string[];
}

/** Users & access › Users, with what the filters and invite dialog offer. */
export interface UsersView extends ListResponse<UserRow> {
  stats: Stat[];
  departments: string[];
  groups: { name: string; department: string }[];
  roles: string[];
}

/** Body of POST /admin/v1/users/invitations. */
export interface UserInvite {
  emails: string[];
  group: string;
  role: string;
}

/** One row of a CSV of local accounts, and what the import would do with it. */
export interface ImportRow {
  row: number;
  name: string;
  contact: string;
  ready: boolean;
  check: string;
}

/** Body of POST /admin/v1/users/import (sample: use the built-in sample file). */
export interface UserImport {
  /** CSV text, or empty with sample = true. */
  csv: string;
  sample: boolean;
  /** false only checks the rows. */
  create: boolean;
}

export interface UserImportResult {
  rows: ImportRow[];
  created: number;
}

/** What the create wizard offers. */
export interface CreateOptions {
  kinds: { id: "staff" | "contract" | "consultant"; label: string; note: string }[];
  departments: string[];
  offices: string[];
  sponsors: PersonChoice[];
  templates: string[];
  /** Groups a local account may join, by department (no admin groups). */
  groupsByDepartment: { department: string; groups: string[] }[];
  /** Assistants and the groups in their rollout audience, to preview what a person could use. */
  audiences: { assistant: string; groups: string[] }[];
  methods: { label: string; note: string }[];
  networks: string[];
  sendBy: string[];
}

/** Body of POST /admin/v1/users/local. */
export interface LocalUserCreate {
  kind: CreateOptions["kinds"][number]["id"];
  name: string;
  email: string;
  mobile: string;
  empId: string;
  department: string;
  office: string;
  agency: string;
  sponsorId: string;
  template: string;
  groups: string[];
  method: string;
  /** ISO date; required for contract and consultant accounts. */
  expires: string;
  network: string;
  sendBy: string;
}

/** A one-time activation for a new or re-invited local account. */
export interface Activation {
  userId: string;
  name: string;
  link: string;
  code: string;
  sentTo: string;
}

/** Everything on a person's page except effective access (see getEffectiveAccess). */
export interface UserDetail {
  id: string;
  name: string;
  email: string;
  department: string;
  office: string;
  grade: string;
  source: "Directory" | "Local";
  status: string;
  mfa: boolean;
  role: string;
  roles: string[];
  groups: { id: string; name: string }[];
  /** Local accounts only. */
  local: { empId: string; agency: string; sponsor: string; expires: string; method: string; template: string } | null;
  manager: string | null;
  stats: { label: string; value: number }[];
  owns: string[];
  signIn: { method: string; lastSignIn: string; failed: number };
  devices: { id: string; name: string; kind: string; when: string }[];
  activity: { when: string; what: string; where: string; result: string; blocked: boolean }[];
  history: { when: string; change: string; by: string }[];
}

/** Body of PATCH /admin/v1/users/{userId}. */
export interface UserUpdate {
  role?: string;
  status?: "Active" | "Suspended";
}

/** Body of POST /admin/v1/users/{userId}/actions/request-extension. */
export interface ExtensionRequest {
  ends: string;
  reason: string;
}

/** A department: made of directory groups; decides what its members see and whose budget pays. */
export interface DepartmentRow {
  id: string;
  name: string;
  groups: string[];
  members: number;
  admin: string;
  /** Assistants its members can use: its own and any rolled out to one of its groups. */
  assistants: string[];
  connectors: string[];
  /** Monthly AI budget, formatted. */
  budget: string;
}

/** Users & access › Departments. */
export interface DepartmentsView extends ListResponse<DepartmentRow> {
  peopleCovered: number;
  /** Every directory group, for the department editor. */
  groups: { name: string; members: number; department: string | null }[];
  /** Groups not in any department: their members can open every department read-only. */
  unmappedGroups: string[];
  people: string[];
}

/** Body of PATCH /admin/v1/access/departments/{departmentId}. */
export interface DepartmentUpdate {
  /** Directory groups in the department (replaces the list; a group moves out of its old department). */
  groups?: string[];
}

/** Body of POST /admin/v1/access/departments. */
export interface DepartmentCreate {
  name: string;
  /** First directory group; it moves here from any other department. */
  group: string;
  admin: string;
}

/** Everything Users & access › Vendors & partners shows apart from its tables. */
export interface VendorsSummary {
  stats: Stat[];
  accessPackagesItems: ListItem[];
  accessPackagesItems2: ListItem[];
  accessPackagesItems3: ListItem[];
  accessPackagesItems4: ListItem[];
  accessPackagesItems5: ListItem[];
}

/** A row of the "Vendors & partners" table on Users & access › Vendors & partners. */
export interface VendorsRow {
  id: string;
  organisation: string;
  organisationNote: string;
  contract: string;
  sponsor: string;
  accessPackage: string;
  people: string;
  ends: string;
  status: string;
  to: string;
}

/** Editable settings on Users & access › Consumer channels. */
export interface ConsumersSettings {
  websiteChat: boolean;
  whatsapp: boolean;
  consumerMobileApp: boolean;
  phoneVoiceIvr: boolean;
  ifMobileIsnT: boolean;
  verifiedSessionLasts: string;
  wrongCodesBefore1: string;
  messagesPerNumber: string;
  handOverPerson: boolean;
}

/** Everything Users & access › Consumer channels shows apart from its tables. */
export interface ConsumersSummary {
  stats: Stat[];
  items: ListItem[];
  items2: ListItem[];
  items3: ListItem[];
  items4: ListItem[];
  consumersCanDoItems: ListItem[];
  consumersCanDoItems2: ListItem[];
  consumersCanDoItems3: ListItem[];
  verifyingTheyItems: ListItem[];
  limitsHandoverItems: ListItem[];
  settings: ConsumersSettings;
}

/** Everything Users & access › External activity shows apart from its tables. */
export interface ExternalSummary {
  stats: Stat[];
  consumersAskAbout: BreakdownItem[];
  consumerConversationsDetails: KeyValue[];
}

/** A row of the "Flagged" table on Users & access › External activity. */
export interface FlaggedRow {
  id: string;
  ref: string;
  channel: string;
  happened: string;
  utinixDid: string;
}

/** A row of the "Vendor activity" table on Users & access › External activity. */
export interface VendorActivityRow {
  id: string;
  organisation: string;
  peopleActive: string;
  questions: string;
  blocked: string;
  budgetUsed: string;
  budgetUsedPct: number;
  to: string;
}

/** Everything Users & access › Sessions & devices shows apart from its tables. */
export interface SessionsSummary {
  stats: Stat[];
  items: ListItem[];
}

/** A row of the "Sessions & devices" table on Users & access › Sessions & devices. */
export interface SessionsRow {
  id: string;
  person: string;
  personNote?: string;
  app: string;
  device: string;
  network: string;
  place: string;
  for: string;
  risk: string;
}

/** Editable settings on Users & access › Directory & SSO. */
export interface DirectorySettings {
  sessionLength: string;
  removeAccessLeaversImmediately: boolean;
  allowMobileAppSign: boolean;
}

/** Everything Users & access › Directory & SSO shows apart from its tables. */
export interface DirectorySummary {
  items: ListItem[];
  detailsDetails: KeyValue[];
  items2: ListItem[];
  detailsDetails2: KeyValue[];
  settings: DirectorySettings;
}

/** A row of the "Attribute mapping" table on Users & access › Directory & SSO. */
export interface AttributeMappingRow {
  id: string;
  utinixField: string;
  directoryAttribute: string;
  used: string;
}

/** Editable settings on Users & access › Sign-in policies. */
export interface SigninSettings {
  minimumLength: string;
  checkAgainstBreachedPasswords: boolean;
  lockAfterFailedAttempts: string;
  authenticatorApp: boolean;
  securityKeyFido2: boolean;
  smsOneTimeCode: boolean;
  emailOneTimeCode: boolean;
  linkLocalAccountWhen: boolean;
  activationLinksLast: string;
}

/** Everything Users & access › Sign-in policies shows apart from its tables. */
export interface SigninSummary {
  localAccountPasswordsItems: ListItem[];
  settings: SigninSettings;
}

/** Everything Vendor › overview shows apart from its tables. */
export interface VendorOverviewView {
  title?: string;
  subtitle?: string;
  items?: ListItem[];
}

/** A row of the "vendor-overview" table on Vendor › overview. */
export interface VendorOverviewRow {
  id: string;
  person?: string;
  emailMobile?: string;
  lastActive?: string;
  secondFactorTrend?: "up" | "down";
  status?: string;
}

/** Everything Vendor › people shows apart from its tables. */
export interface VendorPeopleView {
  title?: string;
  subtitle?: string;
  items?: ListItem[];
}

/** A row of the "vendor-people" table on Vendor › people. */
export interface VendorPeopleRow {
  id: string;
  person?: string;
  emailMobile?: string;
  lastActive?: string;
  secondFactorTrend?: "up" | "down";
  status?: string;
}

/** Editable settings on Vendor › access. */
export interface VendorAccessSettings {
  secondFactorEverySign?: boolean;
  vendorPortalOnlySeparate?: boolean;
  watermarkNameTimeEvery?: boolean;
  downloadsCopyOutBlocked?: boolean;
  allowedNetworksTheirOffice?: boolean;
  mobileApp?: boolean;
}

/** Everything Vendor › access shows apart from its tables. */
export interface VendorAccessView {
  title?: string;
  subtitle?: string;
  items?: ListItem[];
  packageProjectCollaborationItems?: ListItem[];
  sharedThemItems?: ListItem[];
  limitsDetails?: KeyValue[];
  settings?: VendorAccessSettings;
}

/** Everything Vendor › activity shows apart from its tables. */
export interface VendorActivityView {
  title?: string;
  subtitle?: string;
  items?: ListItem[];
}

/** A row of the "vendor-activity" table on Vendor › activity. */
export interface VendorActivityRow2 {
  id: string;
  when?: string;
  person?: string;
  what?: string;
  result?: string;
}

/** Editable settings on Vendor › settings. */
export interface VendorSettingsSettings {
  sponsor?: string;
  termsFirstSign?: boolean;
}

/** Everything Vendor › settings shows apart from its tables. */
export interface VendorSettingsView {
  title?: string;
  subtitle?: string;
  items?: ListItem[];
  text?: string;
  text2?: string;
  text3?: string;
  text4?: string;
  settings?: VendorSettingsSettings;
}
