import type {
  HistoryLoadIssues,
  HistoryLoadReport,
} from "../types/history-load";

export const ORDERS_FILE = "Pedidos 2025-2026 - Comercial.xlsx";
export const TITLES_FILE = "titulos.csv";
const generation = "a".repeat(64);

/** The card's example: the orders file with 15.359 lines read. */
export const reportFixture: HistoryLoadReport = {
  run: {
    id: 7,
    startedAt: "2026-12-03T13:00:00.000Z",
    endedAt: "2026-12-03T13:02:30.000Z",
    generation,
  },
  files: [
    {
      sourceFile: ORDERS_FILE,
      read: 15_359,
      corrected: 412,
      discarded: 30,
      pending: 18,
      problems: [
        { action: "corrected", reason: "date_format", count: 412 },
        { action: "discarded", reason: "duplicate_item", count: 30 },
        { action: "pending", reason: "customer_unmatched", count: 18 },
      ],
    },
    {
      sourceFile: TITLES_FILE,
      read: 8_313,
      corrected: 0,
      discarded: 2,
      pending: 0,
      problems: [{ action: "discarded", reason: "new_reason", count: 2 }],
    },
  ],
};

export function issuesFixture(
  items: HistoryLoadIssues["items"],
  overrides: Partial<HistoryLoadIssues> = {},
): HistoryLoadIssues {
  return {
    run: { id: 7, generation },
    items,
    page: 1,
    pageSize: 50,
    total: items.length,
    ...overrides,
  };
}

export const pendingLine = {
  sourceFile: ORDERS_FILE,
  sourceLine: 8_231,
  action: "pending" as const,
  reason: "customer_unmatched",
};
export const correctedLine = {
  sourceFile: ORDERS_FILE,
  sourceLine: 20,
  action: "corrected" as const,
  reason: "date_format",
};
export const titleLine = {
  sourceFile: TITLES_FILE,
  sourceLine: 6,
  action: "discarded" as const,
  reason: "new_reason",
};
