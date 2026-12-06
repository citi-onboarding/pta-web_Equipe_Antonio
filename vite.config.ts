import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { configDefaults, defineConfig } from "vitest/config";

import { parseEnvironment } from "./src/shared/lib/env/schema.ts";

/**
 * Stops `vite build` when a public variable fails the portal's environment
 * schema, so an invalid value is never published. It checks `config.env`, the
 * values Vite embeds in the bundle. The dev server, the preview and the tests
 * keep the check the portal runs when the page loads.
 */
function validatePublicEnvironment(): Plugin {
  return {
    name: "distrilux:validate-public-environment",
    configResolved(config) {
      if (config.command === "build") parseEnvironment(config.env);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), validatePublicEnvironment()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: "jsdom",
    exclude: [...configDefaults.exclude, "e2e/**"],
    setupFiles: ["./src/shared/testing/setup.ts"],
    // A busy machine must not fail correct tests. Four workers stop jsdom
    // workers from competing with each other for the CPU (the default is one
    // per core, minus one), and 30 s leaves a slow but correct test room to
    // finish. A test that sets its own limit keeps it. The Testing Library
    // wait limit is in the setup file.
    maxWorkers: 4,
    testTimeout: 30_000,
    // The tests assume the default scheduler interval. A local .env that
    // mirrors production (30 minutes, say) must not change their clock.
    env: { VITE_ERP_SYNC_INTERVAL_MINUTES: "60" },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/features/example/**", "src/main.tsx"],
      thresholds: {
        "src/shared/lib/**": {
          lines: 90,
          functions: 90,
          statements: 90,
          branches: 85,
        },
      },
    },
  },
});
