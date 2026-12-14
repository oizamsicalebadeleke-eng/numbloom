import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:1420", trace: "off" },
  webServer: { command: "npm run dev", port: 1420, reuseExistingServer: true },
});
