import { defineConfig, devices } from "@playwright/test";

const previewPort = 4173;
const developmentPort = 5174;
const previewURL = `http://127.0.0.1:${previewPort}`;
const developmentURL = `http://127.0.0.1:${developmentPort}`;
const developmentTests = "**/*.dev.spec.ts";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: developmentTests,
      use: { ...devices["Desktop Chrome"], baseURL: previewURL },
    },
    {
      name: "chromium-dev-preview",
      testMatch: developmentTests,
      use: { ...devices["Desktop Chrome"], baseURL: developmentURL },
    },
  ],
  webServer: [
    {
      command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${previewPort}`,
      url: `${previewURL}/health.json`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `pnpm dev --host 127.0.0.1 --port ${developmentPort}`,
      url: `${developmentURL}/health.json`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
