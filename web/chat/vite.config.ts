import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Utinix AI SPA. Static bundle only: no Node server in production; the API pod serves it.
export default defineConfig({
  plugins: [react()],
  server: {
    // Until endpoints land, run the Prism mock of contracts/openapi on :4010 (make mock-api).
    proxy: { "/api": "http://127.0.0.1:4010", "/admin": "http://127.0.0.1:4010" },
  },
});
