import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 18000,
  use: { baseURL: "http://127.0.0.1:4761", trace: "off" },
  webServer: {
    command: "node_modules/.bin/vite --host 127.0.0.1 --port 4761 --strictPort",
    url: "http://127.0.0.1:4761/tests/",
    reuseExistingServer: false,
  },
});
