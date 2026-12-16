import react from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import { defineConfig, loadEnv } from "vite";

// Utinix Admin SPA. Static bundle only: no Node server in production; the API pod serves it.
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Mocks run in development (unless VITE_API_MOCKS=false) and in builds made with VITE_API_MOCKS=true.
  // Mock builds are for local demos only; never deploy them.
  const mocks = command === "serve" ? env.VITE_API_MOCKS !== "false" : env.VITE_API_MOCKS === "true";
  return {
    define: {
      // Single source of truth for runtime flags (main.tsx reads these, not import.meta.env directly).
      __UTINIX_API_MOCKS__: JSON.stringify(mocks),
      // Capability flags enabled in this build. Defaults to empty set: all actions hidden.
      // In local demo builds with mocks, a subset can be enabled for testing.
      __UTINIX_CAPABILITIES__: JSON.stringify(
        mocks
          ? [
              "APPROVE_REQUEST",
              "APPROVE_INTEGRATION",
              "SUSPEND_USER",
              "SIGN_OUT_EVERYWHERE",
              "EXTEND_ACCOUNT",
              "SAVE_DRAFT",
              "CHANGE_OWNER",
              "EXPORT",
              "HOLD",
              "SEARCH",
              "ERASE",
              "SAVE_SETTINGS",
              "SAVE_BRANDING",
              "CREATE_BRANDING",
              "CONTACT_SUPPORT",
              "ASK_ABOUT_SOVEREIGN",
              "SAVE_NOTIFICATIONS",
              "WEBHOOK",
            ]
          : [],
      ),
    },
    // The msw plugin serves (and, for mock builds, emits) the Mock Service Worker script.
    plugins: [react(), ...(mocks ? [msw({ mode: "worker-only" })] : [])],
    server: {
      // With VITE_API_MOCKS=false, /admin and /api go to the Prism mock of contracts/openapi on :4010
      // (make mock-api), or to a local backend on that port.
      proxy: { "/api": "http://127.0.0.1:4010", "/admin": "http://127.0.0.1:4010" },
    },
  };
});
