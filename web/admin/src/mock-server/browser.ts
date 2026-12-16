// Starts the mock API. Loaded only when VITE_API_MOCKS is on (see main.tsx).
// Mocks are for local development/demo only. They must never answer real /admin calls in production.
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

export async function startMockServer() {
  if (typeof window === "undefined" || !isLocalHost(window.location.hostname)) {
    throw new Error("Mock API is only allowed on localhost. Build without VITE_API_MOCKS for real environments.");
  }
  await setupWorker(...handlers).start({ onUnhandledFrame: "bypass", quiet: true });
}
