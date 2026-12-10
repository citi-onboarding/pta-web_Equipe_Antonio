import { z } from "zod";

/**
 * Response schema of `GET /api/v1/monitoring-metrics` (back S3-19, PR #60).
 * Checked against `monitoring-metrics.schemas.ts` on the back `develop` at
 * 0057163 (PR #60 merged as c1bf4b6), on 2026-12-09: same fields, types,
 * nullable fields and `reason` values; only the `blockedOrders` description
 * changed (credit-limit blocks only). A null block or figure stays null: it means "not measured",
 * never zero.
 */
const yearMonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const countSchema = z.number().int().nonnegative();
const recifeDaySchema = z.iso.date();

export const portalShareReasons = [
  "portal_writes_off",
  "erp_count_not_started",
  "erp_order_listing_unordered",
  "erp_order_date_missing",
  "erp_count_partial",
  "erp_count_zero",
  "erp_count_below_portal",
] as const;

export type PortalShareReason = (typeof portalShareReasons)[number];

const portalShareSchema = z
  .object({
    portalOrders: countSchema,
    erpOrders: countSchema.nullable(),
    erpOrdersWithPortalReference: countSchema.nullable(),
    shareBasisPoints: countSchema.nullable(),
    erpCoverage: z.enum(["complete", "partial", "unavailable"]),
    reason: z.enum(portalShareReasons).nullable(),
  })
  .refine(
    ({ shareBasisPoints, erpOrders }) =>
      shareBasisPoints === null || erpOrders !== null,
    {
      path: ["erpOrders"],
      message: "A share needs the ERP order count it comes from.",
    },
  );

const creditSchema = z.object({
  blockedOrders: countSchema,
  decisions: z.object({
    approvedByFinance: countSchema,
    rejectedByFinance: countSchema,
    approvedByManager: countSchema,
    rejectedByManager: countSchema,
  }),
  decidedOrders: countSchema,
});

const triageCorrectionsSchema = z.object({
  orderDrafts: countSchema.nullable(),
  orderFieldsExtracted: countSchema.nullable(),
  orderFieldsCorrected: countSchema.nullable(),
  contractsMeasured: countSchema,
  contractFieldsProposed: countSchema,
  contractFieldsCorrected: countSchema,
  contractsNotMeasured: countSchema,
});

const churnContactsSchema = z.object({
  contactedCustomers: countSchema,
  returnedCustomers: countSchema,
  stillObserving: countSchema,
});

const monthSchema = z.object({
  month: yearMonthSchema,
  coverage: z.enum(["complete", "partial"]),
  portalShare: portalShareSchema.nullable(),
  credit: creditSchema.nullable(),
  triageCorrections: triageCorrectionsSchema.nullable(),
  churnContacts: churnContactsSchema.nullable(),
});

export const monitoringMetricsSchema = z.object({
  generatedAt: z.iso.datetime(),
  timezone: z.literal("America/Recife"),
  from: yearMonthSchema,
  to: yearMonthSchema,
  months: z.array(monthSchema),
  pendingFinanceNow: countSchema,
  erpCountedThrough: z.iso.datetime().nullable(),
  lastErpSyncAt: z.iso.datetime().nullable(),
  measuredSince: z.object({
    orders: recifeDaySchema.nullable(),
    erpOrderCount: recifeDaySchema.nullable(),
    orderImports: recifeDaySchema.nullable(),
    contractCorrections: recifeDaySchema.nullable(),
    churnContacts: recifeDaySchema.nullable(),
  }),
});

export type MonitoringMetrics = z.output<typeof monitoringMetricsSchema>;
export type MonitoringMonth = MonitoringMetrics["months"][number];
export type MeasuredSince = MonitoringMetrics["measuredSince"];
export type MonitoringPeriod = { from: string; to: string };
