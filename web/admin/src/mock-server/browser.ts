// Starts the mock API. Loaded only when VITE_API_MOCKS is on (see main.tsx).
// Mock Service Worker intercepts real fetch calls, so they show in the browser's Network tab.
// Mocks run only on this machine (#54): on any other host, or when the service worker cannot
// start, this throws instead of answering in the page, so a real /admin call never gets mock data.
import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export async function startMockServer() {
  if (!LOCAL_HOSTS.has(window.location.hostname)) {
    throw new Error("Mock API refused: mocks run only on localhost. Build without VITE_API_MOCKS for this host.");
  }
  await setupWorker(...handlers).start({ onUnhandledFrame: "bypass", quiet: true });
}
