import "@utinix/design/tokens.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { NotifyProvider } from "./components";
import { ColorModeProvider } from "./layout/colorMode";

declare const __UTINIX_API_MOCKS__: boolean | undefined;

const root = document.getElementById("root");
if (!root) throw new Error("#root missing from index.html");

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (error && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (status === 401 || status === 403 || status === 404) return false;
  }
  return true;
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } },
});

// Flag is computed once in vite.config.ts and injected as __UTINIX_API_MOCKS__.
const useMocks = typeof __UTINIX_API_MOCKS__ === "boolean" ? __UTINIX_API_MOCKS__ : false;

async function start() {
  if (useMocks) {
    const { startMockServer } = await import("./mock-server/browser");
    await startMockServer();
  }
  createRoot(root as HTMLElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ColorModeProvider>
            <NotifyProvider>
              <App />
            </NotifyProvider>
          </ColorModeProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>,
  );
}

void start();
