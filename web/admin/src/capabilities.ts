// Capability flags gate unfinished action endpoints until their backend layer is built.
// Web/AGENTS.md: "A capability that is not built is hidden by its server-side flag, never
// shown with a demo toast." The flags are injected at build time via vite `define`.
// In production the set is empty: every action endpoint is hidden until Keystone, Conduit,
// Shield, etc. serve their capability flags from a real backend.
export type Capability =
  | "CHANGE_REQUEST"    // four-eyes ChangeRequest flow (I-9)
  | "EXPORT"            // export reports, CSVs, logs
  | "SEARCH"            // eDiscovery / personal data search
  | "ERASE"             // erase a person's data
  | "HOLD"              // legal holds
  | "WEBHOOK"           // admin API webhooks
  | "RUN_REDTEAM"       // guardrail red-team suites
  | "EDIT_TOPICS"       // guardrail topic rails
  | "TEST_PII"          // guardrail PII testing
  | "CREATE_ROUTE"      // gateway routing rules
  | "EDIT_ROUTE"        // gateway routing rules (one row)
  | "ADD_BUDGET"        // gateway budgets
  | "TEMP_BUDGET"       // temporary budget increase
  | "CREATE_KEY"        // gateway API keys
  | "APPROVE_REQUEST"   // access request approve/decline
  | "APPROVE_INTEGRATION" // integration approval queue
  | "SUSPEND_USER"      // suspend a user account
  | "SIGN_OUT_EVERYWHERE" // sign out a user from all devices
  | "EXTEND_ACCOUNT"      // extend a user account expiry
  | "SAVE_DRAFT"        // assistant draft save
  | "CHANGE_OWNER"      // assistant owner change
  | "SAVE_SETTINGS"     // generic settings save
  | "CREATE_BRANDING"   // branding banners
  | "SAVE_BRANDING"     // branding save
  | "CONTACT_SUPPORT"   // contact support
  | "ASK_ABOUT_SOVEREIGN" // sovereign edition enquiry
  | "SAVE_NOTIFICATIONS"; // notification settings

declare const __UTINIX_CAPABILITIES__: string | readonly Capability[] | undefined;

function parseCapabilities(raw: string | readonly Capability[] | undefined): Capability[] {
  if (raw === undefined) return [];
  if (Array.isArray(raw)) {
    return raw.filter((c): c is Capability => typeof c === "string");
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- build-time injected constant, validated at runtime
    const value = JSON.parse(raw as string);
    if (!Array.isArray(value)) return [];
    const result: Capability[] = [];
    for (const item of value) {
      if (typeof item === "string") result.push(item as Capability);
    }
    return result;
  } catch {
    // Ignore malformed JSON; default to no capabilities.
  }
  return [];
}

/** Capabilities enabled in the current build. Injected by vite.config.ts. */
const enabled = new Set<Capability>(parseCapabilities(__UTINIX_CAPABILITIES__));

/** True if the named capability is enabled in this build. */
export function hasCapability(capability: Capability): boolean {
  return enabled.has(capability);
}

/** All capabilities currently enabled (for debugging/diagnostics only). */
export function listCapabilities(): Capability[] {
  return Array.from(enabled);
}
