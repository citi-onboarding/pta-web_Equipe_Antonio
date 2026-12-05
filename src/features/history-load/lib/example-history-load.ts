import type {
  HistoryLoadAction,
  HistoryLoadIssue,
  HistoryLoadIssueFilters,
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";

const PAGE_SIZE = 50;
const GENERATION = "e".repeat(64);
const RUN = { id: 1, generation: GENERATION };

type ExampleProblem = [HistoryLoadAction, string, number];
type ExampleFile = {
  sourceFile: string;
  read: number;
  problems: ExampleProblem[];
};

// Invented figures: small enough to read, large enough for two pages.
const FILES: ExampleFile[] = [
  {
    sourceFile: "Clientes - Comercial.xlsx",
    read: 129,
    problems: [
      ["discarded", "duplicate_customer", 3],
      ["pending", "customer_unmatched", 2],
    ],
  },
  {
    sourceFile: "Pedidos 2025-2026 - Comercial.xlsx",
    read: 2_480,
    problems: [
      ["corrected", "date_format", 24],
      ["discarded", "duplicate_item", 12],
      ["pending", "customer_unmatched", 9],
      ["pending", "seller_unmatched", 4],
    ],
  },
  {
    sourceFile: "titulos.csv",
    read: 1_310,
    problems: [
      ["corrected", "money_format", 6],
      ["discarded", "erp_cutoff", 5],
      ["pending", "title_conflict", 3],
    ],
  },
];

function sum(file: ExampleFile, action: HistoryLoadAction) {
  return file.problems
    .filter(([problemAction]) => problemAction === action)
    .reduce((total, [, , count]) => total + count, 0);
}

/** Each problem's lines, spread over the file at a fixed step. */
const LINES: HistoryLoadIssue[] = FILES.flatMap((file, fileIndex) =>
  file.problems.flatMap(([action, reason, count], problemIndex) =>
    Array.from({ length: count }, (_, index) => ({
      sourceFile: file.sourceFile,
      sourceLine: 2 + (problemIndex + 1) * 7 + index * 37 + fileIndex,
      action,
      reason,
    })),
  ),
).sort(
  (a, b) =>
    a.sourceFile.localeCompare(b.sourceFile) || a.sourceLine - b.sourceLine,
);

export function exampleHistoryLoadReport(): HistoryLoadReport {
  return {
    run: {
      ...RUN,
      startedAt: "2026-12-03T13:00:00Z",
      endedAt: "2026-12-03T13:02:00Z",
    },
    files: FILES.map((file) => ({
      sourceFile: file.sourceFile,
      read: file.read,
      corrected: sum(file, "corrected"),
      discarded: sum(file, "discarded"),
      pending: sum(file, "pending"),
      problems: file.problems.map(([action, reason, count]) => ({
        action,
        reason,
        count,
      })),
    })),
  };
}

export function getExampleHistoryLoadIssues({
  file,
  type,
  page,
}: HistoryLoadIssueFilters): HistoryLoadIssues {
  const matching = LINES.filter(
    (line) =>
      (file === undefined || line.sourceFile === file) &&
      (type === undefined || line.reason === type),
  );
  const start = (page - 1) * PAGE_SIZE;
  return {
    run: RUN,
    items: matching.slice(start, start + PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    total: matching.length,
  };
}
