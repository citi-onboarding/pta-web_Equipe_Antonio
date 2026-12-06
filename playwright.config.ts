import { defineConfig, devices } from "@playwright/test";

const previewPort = 4173;
const previewURL = `http://127.0.0.1:${previewPort}`;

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
      use: { ...devices["Desktop Chrome"], baseURL: previewURL },
    },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${previewPort}`,
    // The browser tests assume these values, whatever the local .env says.
    // Variables already set win over .env files in Vite.
    env: {
      VITE_API_URL: "http://localhost:3001",
      VITE_ERP_SYNC_INTERVAL_MINUTES: "60",
      VITE_SALES_DASHBOARD_SOURCE: "example",
      VITE_ORDERS_SOURCE: "example",
      VITE_CUSTOMER_LOOKUP_SOURCE: "example",
      VITE_TRIAGE_SOURCE: "example",
      VITE_HISTORY_LOAD_SOURCE: "example",
      VITE_CONTRACTS_SOURCE: "example",
      // Sample orders always show sending; "on" keeps the browser tests
      // independent of that rule.
      VITE_ORDER_SUBMISSION: "on",
    },
    url: `${previewURL}/health.json`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
