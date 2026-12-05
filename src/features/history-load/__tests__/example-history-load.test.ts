import { describe, expect, it } from "vitest";

import {
  exampleHistoryLoadReport,
  getExampleHistoryLoadIssues,
} from "../lib/example-history-load";

const report = exampleHistoryLoadReport();

function allLines(filters: { file?: string; type?: string } = {}) {
  const first = getExampleHistoryLoadIssues({ ...filters, page: 1 });
  const pages = Math.ceil(first.total / first.pageSize);
  return Array.from({ length: pages }, (_, index) =>
    getExampleHistoryLoadIssues({ ...filters, page: index + 1 }),
  ).flatMap((page) => page.items);
}

describe("example history load", () => {
  it("has a completed run and balanced, fictitious file counts", () => {
    expect(report.run).not.toBeNull();
    expect(report.files.length).toBeGreaterThan(1);
    for (const file of report.files) {
      const byAction = (action: string) =>
        file.problems
          .filter((problem) => problem.action === action)
          .reduce((sum, problem) => sum + problem.count, 0);
      expect(byAction("discarded")).toBe(file.discarded);
      expect(byAction("pending")).toBe(file.pending);
      expect(file.read).toBeGreaterThanOrEqual(file.discarded + file.pending);
    }
  });

  it("lists exactly the lines its summary counts, per file and reason", () => {
    const lines = allLines();
    for (const file of report.files)
      for (const problem of file.problems)
        expect(
          lines.filter(
            (line) =>
              line.sourceFile === file.sourceFile &&
              line.action === problem.action &&
              line.reason === problem.reason,
          ),
        ).toHaveLength(problem.count);
  });

  it("spans more than one page of 50 lines", () => {
    const first = getExampleHistoryLoadIssues({ page: 1 });

    expect(first.pageSize).toBe(50);
    expect(first.items).toHaveLength(50);
    expect(first.total).toBeGreaterThan(50);
    expect(allLines()).toHaveLength(first.total);
  });

  it("filters by file and by type with a matching total", () => {
    const file = report.files[0]?.sourceFile ?? "";
    const type = "customer_unmatched";
    const filtered = getExampleHistoryLoadIssues({ file, type, page: 1 });

    expect(filtered.items.length).toBeGreaterThan(0);
    expect(filtered.total).toBe(filtered.items.length);
    expect(
      filtered.items.every(
        (line) => line.sourceFile === file && line.reason === type,
      ),
    ).toBe(true);
    expect(
      getExampleHistoryLoadIssues({ type: "missing", page: 1 }),
    ).toMatchObject({ items: [], total: 0 });
  });

  it("orders lines by file and line number", () => {
    const lines = allLines();
    const sorted = [...lines].sort(
      (a, b) =>
        a.sourceFile.localeCompare(b.sourceFile) || a.sourceLine - b.sourceLine,
    );

    expect(lines).toEqual(sorted);
  });
});

describe("example history load file names", () => {
  it("names every sample file as an example", () => {
    for (const file of report.files)
      expect(file.sourceFile).toMatch(/^exemplo-/);
  });
});
