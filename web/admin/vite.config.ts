import react from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import { defineConfig, loadEnv } from "vite";

// Utinix Admin SPA. Static bundle only: no Node server in production; the API pod serves it.
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  // Mocks run in development (unless VITE_API_MOCKS=false) and in builds made with VITE_API_MOCKS=true.
  const mocks = command === "serve" ? env.VITE_API_MOCKS !== "false" : env.VITE_API_MOCKS === "true";
  // One target for the API: Prism (make mock-api) by default, or the API on Spark A over the LAN,
  // VITE_API_TARGET=https://192.168.0.127:8443 with VITE_API_MOCKS=false (#130).
  const target = env.VITE_API_TARGET ?? "http://127.0.0.1:4010";
  // changeOrigin sends the Spark's own Host; xfwd keeps localhost:5174 in X-Forwarded-Host, so
  // Keycloak returns the sign-in here and the __Host- cookies are set on this origin. secure:false
  // only because the Spark's certificate is signed by the dev CA, which Node does not trust.
  const api = { target, changeOrigin: true, secure: false, xfwd: true };
  return {
    // The flag is worked out once, here, and read by main.tsx and config/capabilities.ts (#54).
    define: { __API_MOCKS__: JSON.stringify(mocks) },
    // The msw plugin serves (and, for mock builds, emits) the Mock Service Worker script.
    plugins: [react(), ...(mocks ? [msw({ mode: "worker-only" })] : [])],
    server: {
      // Trailing slashes keep console routes such as /api-catalogue out of the proxy. /auth is the
      // Keystone sign-in, so the session cookie is set on this origin.
      proxy: { "/api/": api, "/admin/": api, "/auth/": api },
    },
  };
});
