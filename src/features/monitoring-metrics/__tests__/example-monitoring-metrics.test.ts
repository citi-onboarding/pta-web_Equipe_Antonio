import { describe, expect, it } from "vitest";

import { getExampleMonitoringMetrics } from "../lib/example-monitoring-metrics";
import { monitoringMetricsSchema } from "../types/monitoring-metrics";

// 9 December 2026, 14:40 in Recife: the current month is 2026-12.
const now = Date.parse("2026-12-09T14:40:00-03:00");

describe("getExampleMonitoringMetrics", () => {
  it("answers the last closed month by default, with the card example of 10 of 20 orders", async () => {
    const metrics = await getExampleMonitoringMetrics(undefined, now);

    expect(monitoringMetricsSchema.parse(metrics)).toEqual(metrics);
    expect([metrics.from, metrics.to]).toEqual(["2026-11", "2026-11"]);
    expect(metrics.months).toHaveLength(1);
    expect(metrics.months[0]?.portalShare).toMatchObject({
      portalOrders: 10,
      erpOrders: 20,
      shareBasisPoints: 5000,
      reason: null,
    });
  });

  it("covers every chosen month, oldest first", async () => {
    const metrics = await getExampleMonitoringMetrics(
      { from: "2026-09", to: "2026-12" },
      now,
    );

    expect(metrics.months.map(({ month }) => month)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
  });

  it("shows a month before the ERP count with no share and no triage block", async () => {
    const metrics = await getExampleMonitoringMetrics(
      { from: "2026-09", to: "2026-09" },
      now,
    );

    expect(metrics.months[0]).toMatchObject({
      portalShare: {
        shareBasisPoints: null,
        reason: "erp_count_not_started",
      },
      triageCorrections: null,
    });
  });

  it("marks the current month as partial", async () => {
    const metrics = await getExampleMonitoringMetrics(
      { from: "2026-12", to: "2026-12" },
      now,
    );

    expect(metrics.months[0]?.coverage).toBe("partial");
  });

  it("stamps the answer with the given moment", async () => {
    const metrics = await getExampleMonitoringMetrics(undefined, now);

    expect(Date.parse(metrics.generatedAt)).toBe(now);
  });
});
