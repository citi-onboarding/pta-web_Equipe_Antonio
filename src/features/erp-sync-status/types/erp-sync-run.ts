import { z } from "zod";

import { syncInstant } from "./erp-sync-status";

/** The body of `POST /api/v1/erp-sync/run`, also sent with 409 and 502. */
export const erpSyncRunResultSchema = z.object({
  status: z.enum([
    "completed",
    "interrupted",
    "cooling_down",
    "already_running",
    "failed",
  ]),
  kind: z.string().optional(),
  until: syncInstant.optional(),
});

const count = z.number().int().min(0);

export const erpSyncRunRecordSchema = z.object({
  id: z.number().int(),
  kind: z.enum(["erp_sync", "history_load"]),
  startedAt: syncInstant.unwrap(),
  endedAt: syncInstant,
  result: z.enum(["running", "completed", "interrupted", "failed"]),
  failureKind: z.string().nullable(),
  failureHttpStatus: z.number().int().nullable(),
  recordsSaved: z.object({
    customers: count,
    products: count,
    receivables: count,
    total: count,
  }),
  rateLimitWaits: count,
  outageRetries: count,
});

export const erpSyncRunListSchema = z.object({
  items: z.array(erpSyncRunRecordSchema),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(100),
  total: count,
});

/** What a manual round ended with, as the page explains it. */
export type ErpSyncRunOutcome =
  | { kind: "completed" }
  | { kind: "interrupted" }
  | { kind: "cooling_down"; until: number | null }
  | { kind: "already_running" }
  | { kind: "failed"; failureKind: string | null }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

export type ErpSyncRunRecord = z.infer<typeof erpSyncRunRecordSchema>;
export type ErpSyncRunList = z.infer<typeof erpSyncRunListSchema>;
