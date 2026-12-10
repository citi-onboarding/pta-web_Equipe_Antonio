import type {
  MonitoringMetrics,
  MonitoringMonth,
  MonitoringPeriod,
} from "../types/monitoring-metrics";
import { addMonths, monthAt, monthsBetween } from "./month-range";

const portalShare = {
  portalOrders: 10,
  erpOrders: 20,
  erpOrdersWithPortalReference: 9,
  shareBasisPoints: 5000,
  erpCoverage: "complete",
  reason: null,
} as const;

function exampleMonth(
  month: string,
  lastClosed: string,
  current: string,
): MonitoringMonth {
  if (month === current) {
    return {
      month,
      coverage: "partial",
      portalShare: {
        portalOrders: 4,
        erpOrders: 7,
        erpOrdersWithPortalReference: 3,
        shareBasisPoints: null,
        erpCoverage: "partial",
        reason: "erp_count_partial",
      },
      credit: {
        blockedOrders: 1,
        decisions: {
          approvedByFinance: 1,
          rejectedByFinance: 0,
          approvedByManager: 0,
          rejectedByManager: 0,
        },
        decidedOrders: 1,
      },
      triageCorrections: {
        orderDrafts: 2,
        orderFieldsExtracted: 8,
        orderFieldsCorrected: 1,
        contractsMeasured: 0,
        contractFieldsProposed: 0,
        contractFieldsCorrected: 0,
        contractsNotMeasured: 0,
      },
      churnContacts: {
        contactedCustomers: 2,
        returnedCustomers: 0,
        stillObserving: 2,
      },
    };
  }
  if (month < lastClosed) {
    return {
      month,
      coverage: "complete",
      portalShare: {
        portalOrders: 6,
        erpOrders: null,
        erpOrdersWithPortalReference: null,
        shareBasisPoints: null,
        erpCoverage: "unavailable",
        reason: "erp_count_not_started",
      },
      credit: {
        blockedOrders: 3,
        decisions: {
          approvedByFinance: 2,
          rejectedByFinance: 1,
          approvedByManager: 0,
          rejectedByManager: 0,
        },
        decidedOrders: 3,
      },
      triageCorrections: null,
      churnContacts: null,
    };
  }
  return {
    month,
    coverage: "complete",
    portalShare,
    credit: {
      blockedOrders: 4,
      decisions: {
        approvedByFinance: 2,
        rejectedByFinance: 1,
        approvedByManager: 1,
        rejectedByManager: 0,
      },
      decidedOrders: 4,
    },
    triageCorrections: {
      orderDrafts: 3,
      orderFieldsExtracted: 12,
      orderFieldsCorrected: 2,
      contractsMeasured: 1,
      contractFieldsProposed: 9,
      contractFieldsCorrected: 1,
      contractsNotMeasured: 0,
    },
    churnContacts: {
      contactedCustomers: 5,
      returnedCustomers: 2,
      stillObserving: 1,
    },
  };
}

/** Invented figures; the default period is the last closed month, as on the server. */
export async function getExampleMonitoringMetrics(
  period: MonitoringPeriod | undefined,
  now: number,
): Promise<MonitoringMetrics> {
  const current = monthAt(now);
  const lastClosed = addMonths(current, -1);
  const { from, to } = period ?? { from: lastClosed, to: lastClosed };
  const generatedAt = new Date(now).toISOString();
  return {
    generatedAt,
    timezone: "America/Recife",
    from,
    to,
    months: monthsBetween(from, to).map((month) =>
      exampleMonth(month, lastClosed, current),
    ),
    pendingFinanceNow: 3,
    erpCountedThrough: generatedAt,
    lastErpSyncAt: generatedAt,
    measuredSince: {
      orders: "2026-09-01",
      erpOrderCount: "2026-10-01",
      orderImports: "2026-10-15",
      contractCorrections: "2026-11-01",
      churnContacts: "2026-10-20",
    },
  };
}
