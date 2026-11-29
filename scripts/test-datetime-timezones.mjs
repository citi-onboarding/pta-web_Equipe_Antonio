import { spawnSync } from "node:child_process";
import path from "node:path";

const vitest = path.join(process.cwd(), "node_modules/vitest/vitest.mjs");
const testFiles = [
  "src/shared/lib/datetime.test.ts",
  "src/app/layouts/erp-sync-status.test.tsx",
];

// Recife is UTC-3 and Tokyo UTC+9: from noon in Recife it is already the next
// day in Tokyo, so a formatter that falls back to the browser timezone fails.
for (const timezone of ["UTC", "Asia/Tokyo"]) {
  const result = spawnSync(process.execPath, [vitest, "run", ...testFiles], {
    env: { ...process.env, TZ: timezone },
    stdio: "inherit",
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
