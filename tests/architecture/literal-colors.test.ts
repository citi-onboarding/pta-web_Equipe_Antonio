import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const sourceTargets = [
  "src/features/auth",
  "src/features/erp-sync-status",
  "src/app/session",
  "src/app/routes/login-page.tsx",
  "src/features/sales-dashboard",
  "src/features/customer-lookup",
  "src/features/contracts",
  "src/app/routes/dashboard-page.tsx",
  "src/app/routes/overdue-customers-page.tsx",
  "src/app/routes/customers-page.tsx",
  "src/app/routes/customer-detail-page.tsx",
  "src/app/customer-lookup-source.ts",
  "src/features/document-triage",
  "src/app/routes/document-triage-page.tsx",
  "src/app/routes/document-triage-detail-page.tsx",
  "src/app/document-triage-source.ts",
  "src/app/routes/contracts-page.tsx",
  "src/app/contracts-source.ts",
  "src/app/notices-source.ts",
  "src/features/churn-risk",
  "src/app/routes/at-risk-customers-page.tsx",
  "src/app/churn-risk-source.ts",
  "src/features/monitoring-metrics",
  "src/app/routes/monitoring-metrics-page.tsx",
  "src/app/monitoring-metrics-source.ts",
  "src/shared/ui/card.tsx",
  "src/shared/ui/status-chip.tsx",
  "src/shared/ui/button.tsx",
  "src/shared/ui/modal.tsx",
  "src/shared/ui/navigation-link.tsx",
  "src/shared/ui/icon.tsx",
  "src/app/dashboard",
  "src/app/layouts/portal-menu.tsx",
  "src/app/layouts/use-menu-counts.ts",
  "src/shared/ui/toast.tsx",
];

function sourceFiles(target: string): string[] {
  const absolute = path.join(repositoryRoot, target);
  if (/\.[jt]sx?$/.test(target)) {
    return [absolute];
  }
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(target, entry.name);
    return entry.isDirectory()
      ? sourceFiles(child)
      : /\.[jt]sx?$/.test(entry.name)
        ? [path.join(repositoryRoot, child)]
        : [];
  });
}

function findLiteralColors(source: string): string[] {
  const forbidden =
    /\b(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-|#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|-\[/gi;
  return [...source.matchAll(forbidden)].map((match) => match[0]);
}

describe("new auth screens use only semantic colors", () => {
  it.each([
    ['className="text-zinc-600"', "zinc-"],
    ['className="bg-blue-700"', "blue-"],
    ['style={{ color: "#123abc" }}', "#123abc"],
    ['style={{ color: "rgb(1, 2, 3)" }}', "rgb("],
    ['className="h-[20px]"', "-["],
  ])("recognizes %s in the guard itself", (source, expected) => {
    expect(findLiteralColors(source)).toContain(expected);
  });

  it("scans the auth and ERP sync status features and new application screens", () => {
    const files = sourceTargets.flatMap(sourceFiles);
    expect(files.map((file) => path.relative(repositoryRoot, file))).toEqual(
      expect.arrayContaining([
        path.join("src/features/auth/components/sign-in-form.tsx"),
        path.join(
          "src/features/erp-sync-status/components/erp-sync-status-badge.tsx",
        ),
        path.join("src/features/contracts/components/contracts-table.tsx"),
        path.join("src/app/routes/contracts-page.tsx"),
      ]),
    );
    const violations = files.flatMap((file) =>
      findLiteralColors(readFileSync(file, "utf8")).map((value) => ({
        file: path.relative(repositoryRoot, file),
        value,
      })),
    );
    expect(violations).toEqual([]);
  });
});
