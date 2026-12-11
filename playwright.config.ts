import { defineConfig, devices } from "@playwright/test";

const previewPort = 4173;
const previewURL = `http://127.0.0.1:${previewPort}`;
const apiPreviewPort = 4174;
const apiPreviewURL = `http://127.0.0.1:${apiPreviewPort}`;
const apiOutDir = "node_modules/.cache/dist-e2e-api";
const browserEnv = {
  VITE_API_URL: "http://localhost:3001",
  VITE_ERP_SYNC_INTERVAL_MINUTES: "60",
  VITE_SALES_DASHBOARD_SOURCE: "example",
  VITE_CHURN_RISK_SOURCE: "example",
  VITE_ORDERS_SOURCE: "example",
  VITE_CUSTOMER_LOOKUP_SOURCE: "example",
  VITE_TRIAGE_SOURCE: "example",
  VITE_HISTORY_LOAD_SOURCE: "example",
  VITE_CONTRACTS_SOURCE: "example",
  VITE_NOTICES_SOURCE: "example",
  VITE_USERS_SOURCE: "example",
  VITE_MONITORING_METRICS_SOURCE: "example",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { trace: "on-first-retry", screenshot: "only-on-failure" },
  projects: [
    {
      name: "chromium",
      testIgnore: "**/order-two-roles.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: previewURL },
    },
    {
      name: "order-api",
      testMatch: "**/order-two-roles.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: apiPreviewURL },
    },
  ],
  webServer: [
    {
      command: `pnpm build && pnpm exec vite preview --host 127.0.0.1 --port ${previewPort}`,
      env: browserEnv,
      url: `${previewURL}/health.json`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      // Plain commands only: Playwright runs them in cmd.exe on Windows.
      command: `pnpm exec vite build --outDir ${apiOutDir} && pnpm exec vite preview --host 127.0.0.1 --port ${apiPreviewPort} --outDir ${apiOutDir}`,
      env: {
        ...browserEnv,
        VITE_ORDERS_SOURCE: "api",
        VITE_CUSTOMER_LOOKUP_SOURCE: "api",
      },
      url: `${apiPreviewURL}/health.json`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
