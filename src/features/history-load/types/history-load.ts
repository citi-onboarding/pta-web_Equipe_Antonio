import { z } from "zod";

/**
 * Response schemas of the S2-11 routes (pta-back `history-load.schemas.ts`).
 * Checked against `openapi.json` on the back branch `feat/s2-11-relatorio-carga`
 * at 175ce86 (schemas `HistoryLoadReport` and `HistoryLoadIssueList`).
 */
const count = z.number().int().min(0);
const action = z.enum(["corrected", "discarded", "pending"]);
const reason = z.string().regex(/^[a-z][a-z0-9_]*$/);
const generation = z.string().regex(/^[0-9a-f]{64}$/);
const absoluteInstant = z.iso.datetime({ offset: true });

export const historyLoadReportSchema = z.object({
  run: z
    .object({
      id: z.number().int(),
      startedAt: absoluteInstant,
      endedAt: absoluteInstant.nullable(),
      generation: generation.nullable(),
    })
    .nullable(),
  files: z.array(
    z.object({
      sourceFile: z.string().min(1),
      read: count,
      corrected: count,
      discarded: count,
      pending: count,
      problems: z.array(z.object({ action, reason, count })),
    }),
  ),
});

export const historyLoadIssuesSchema = z.object({
  run: z
    .object({ id: z.number().int(), generation: generation.nullable() })
    .nullable(),
  items: z.array(
    z.object({
      sourceFile: z.string().min(1),
      sourceLine: z.number().int().min(1),
      action,
      reason,
    }),
  ),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  total: count,
});

export type HistoryLoadReport = z.infer<typeof historyLoadReportSchema>;
export type HistoryLoadIssues = z.infer<typeof historyLoadIssuesSchema>;
export type HistoryLoadIssue = HistoryLoadIssues["items"][number];
export type HistoryLoadAction = HistoryLoadIssue["action"];

/** The list filters; an absent file or type means every one. */
export type HistoryLoadIssueFilters = {
  file?: string | undefined;
  type?: string | undefined;
  page: number;
};
