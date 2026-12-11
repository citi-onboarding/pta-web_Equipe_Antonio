import { describe, expect, it } from "vitest";

import {
  buildInsight,
  formatPointsDelta,
  formatRatio,
  monthsWithShare,
  ratioBasisPoints,
  totalsOf,
} from "../lib/metric-insights";
import type {
  MonitoringMetrics,
  MonitoringMonth,
} from "../types/monitoring-metrics";

function share(bp: number | null, portalOrders = 10) {
  return {
    portalOrders,
    erpOrders: bp === null ? null : 20,
    erpOrdersWithPortalReference: null,
    shareBasisPoints: bp,
    erpCoverage: "complete" as const,
    reason: null,
  };
}

function month(
  name: string,
  overrides: Partial<MonitoringMonth> = {},
): MonitoringMonth {
  return {
    month: name,
    coverage: "complete",
    portalShare: null,
    credit: null,
    triageCorrections: null,
    churnContacts: null,
    ...overrides,
  };
}

function metrics(months: MonitoringMonth[], pending = 0): MonitoringMetrics {
  return {
    generatedAt: "2026-12-09T17:32:00.000Z",
    timezone: "America/Recife",
    from: "2026-10",
    to: "2026-11",
    months,
    pendingFinanceNow: pending,
    erpCountedThrough: null,
    lastErpSyncAt: null,
    measuredSince: {
      orders: null,
      erpOrderCount: null,
      orderImports: null,
      contractCorrections: null,
      churnContacts: null,
    },
  };
}

describe("ratio helpers", () => {
  it("turns a part of a whole into basis points and text", () => {
    expect(ratioBasisPoints(1, 4)).toBe(2500);
    expect(formatRatio(1, 4)).toBe("25%");
    expect(formatRatio(1, 3)).toBe("33%");
  });

  it("has no ratio over a zero whole", () => {
    expect(ratioBasisPoints(0, 0)).toBeNull();
    expect(formatRatio(3, 0)).toBeNull();
  });

  it("signs a change in percentage points", () => {
    expect(formatPointsDelta(5800, 5000)).toBe("+8 pp");
    expect(formatPointsDelta(4950, 5000)).toBe("−0,5 pp");
    expect(formatPointsDelta(5000, 5000)).toBe("0 pp");
  });
});

describe("totalsOf", () => {
  it("sums measured blocks and skips null ones", () => {
    const totals = totalsOf([
      month("2026-10"),
      month("2026-11", {
        portalShare: share(5000, 7),
        credit: {
          blockedOrders: 5,
          decisions: {
            approvedByFinance: 2,
            rejectedByFinance: 1,
            approvedByManager: 1,
            rejectedByManager: 0,
          },
          decidedOrders: 4,
        },
      }),
    ]);
    expect(totals.portalOrders).toBe(7);
    expect(totals.approved).toBe(3);
    expect(totals.rejected).toBe(1);
    expect(totals.hasCredit).toBe(true);
    expect(totals.hasChurn).toBe(false);
  });
});

describe("monthsWithShare", () => {
  it("lists only months with a computed share, oldest first", () => {
    const list = monthsWithShare([
      month("2026-11", { portalShare: share(6000) }),
      month("2026-10", { portalShare: share(null) }),
      month("2026-09", { portalShare: share(4000) }),
    ]);
    expect(list.map((entry) => entry.month)).toEqual(["2026-09", "2026-11"]);
  });
});

describe("buildInsight", () => {
  it("compares the latest share with the one before", () => {
    const sentence = buildInsight(
      metrics([
        month("2026-10", { portalShare: share(5400) }),
        month("2026-11", { portalShare: share(6200) }),
      ]),
    );
    expect(sentence).toBe(
      "O portal respondeu por 62% dos pedidos do ERP em nov/2026, +8 pp em relação a out/2026.",
    );
  });

  it("does not invent a share when the ERP count is missing", () => {
    const sentence = buildInsight(
      metrics([month("2026-11", { portalShare: share(null, 26) })], 1),
    );
    expect(sentence).toBe(
      "O portal recebeu 26 pedidos no período; a participação sobre o ERP ainda não pode ser calculada.",
    );
  });

  it("says nothing for a period without measured blocks", () => {
    expect(buildInsight(metrics([month("2026-11")]))).toBeNull();
  });
});
