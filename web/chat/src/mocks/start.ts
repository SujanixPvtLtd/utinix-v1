import { mockEnabled } from "config";

export const startMockWorker = async (): Promise<void> => {
  if (!mockEnabled) return;
  const { setupWorker } = await import("msw/browser");
  const { handlers } = await import("./handlers");
  const worker = setupWorker(...handlers);
  await worker.start({
    serviceWorker: { url: "/mockServiceWorker.js" },
    // @ts-expect-error — MSW accepts onUnhandledRequest at runtime; its StartOptions type omits it in some builds
    onUnhandledRequest: "bypass",
  });
};
