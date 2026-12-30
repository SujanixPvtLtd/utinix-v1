import { defineConfig } from "vitest/config";

// `pnpm test` at web/ runs this with the chat app's tests. No browser: components render to HTML.
export default defineConfig({
  define: { __API_MOCKS__: "false" },
  test: { environment: "node", include: ["src/**/*.test.{ts,tsx}"] },
});
