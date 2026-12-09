import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { getMonitoringMetrics } from "../api/get-monitoring-metrics";

const apiOrigin = "http://localhost:3001";
const metricsUrl = `${apiOrigin}/api/v1/monitoring-metrics`;

const month = {
  month: "2026-11",
  coverage: "complete",
  portalShare: {
    portalOrders: 10,
    erpOrders: 20,
    erpOrdersWithPortalReference: 9,
    shareBasisPoints: 5000,
    erpCoverage: "complete",
    reason: null,
  },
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

const metrics = {
  generatedAt: "2026-12-09T14:32:00.000Z",
  timezone: "America/Recife",
  from: "2026-11",
  to: "2026-11",
  months: [month],
  pendingFinanceNow: 3,
  erpCountedThrough: "2026-12-09T13:05:00.000Z",
  lastErpSyncAt: "2026-12-09T13:05:00.000Z",
  measuredSince: {
    orders: "2026-10-01",
    erpOrderCount: "2026-11-02",
    orderImports: null,
    contractCorrections: "2026-11-20",
    churnContacts: "2026-11-10",
  },
};

const client = () =>
  createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer session-token-1" }),
  });

function answer(body: unknown) {
  const received: { url: string; authorization: string | null }[] = [];
  server.use(
    http.get(metricsUrl, ({ request }) => {
      received.push({
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return HttpResponse.json(body as Record<string, unknown>);
    }),
  );
  return received;
}

describe("getMonitoringMetrics", () => {
  it("sends no query for the default period and sends the session token", async () => {
    const received = answer(metrics);

    await expect(getMonitoringMetrics(client())).resolves.toEqual(metrics);
    expect(received).toEqual([
      { url: metricsUrl, authorization: "Bearer session-token-1" },
    ]);
  });

  it("sends the chosen months as from and to", async () => {
    const received = answer(metrics);

    await getMonitoringMetrics(client(), { from: "2026-10", to: "2026-12" });

    expect(received.map((request) => request.url)).toEqual([
      `${metricsUrl}?from=2026-10&to=2026-12`,
    ]);
  });

  it("keeps null blocks and null figures as null, never zero", async () => {
    const sparse = {
      ...metrics,
      months: [
        {
          ...month,
          portalShare: {
            ...month.portalShare,
            erpOrders: null,
            erpOrdersWithPortalReference: null,
            shareBasisPoints: null,
            erpCoverage: "unavailable",
            reason: "erp_count_not_started",
          },
          credit: null,
          triageCorrections: null,
          churnContacts: null,
        },
      ],
      erpCountedThrough: null,
      lastErpSyncAt: null,
    };
    answer(sparse);

    const result = await getMonitoringMetrics(client());

    expect(result.months[0]?.credit).toBeNull();
    expect(result.months[0]?.triageCorrections).toBeNull();
    expect(result.months[0]?.churnContacts).toBeNull();
    expect(result.months[0]?.portalShare?.shareBasisPoints).toBeNull();
    expect(result.erpCountedThrough).toBeNull();
  });

  it("accepts the order triage fields as null before PDF imports existed", async () => {
    answer({
      ...metrics,
      months: [
        {
          ...month,
          triageCorrections: {
            ...month.triageCorrections,
            orderDrafts: null,
            orderFieldsExtracted: null,
            orderFieldsCorrected: null,
          },
        },
      ],
    });

    await expect(getMonitoringMetrics(client())).resolves.toBeDefined();
  });

  it.each(["generatedAt", "months", "pendingFinanceNow", "measuredSince"])(
    "rejects a body without %s",
    async (field) => {
      const rest: Record<string, unknown> = { ...metrics };
      delete rest[field];
      answer(rest);

      await expect(getMonitoringMetrics(client())).rejects.toBeInstanceOf(
        ApiContractError,
      );
    },
  );

  it("rejects an unknown reason and a share that is not whole basis points", async () => {
    answer({
      ...metrics,
      months: [
        {
          ...month,
          portalShare: { ...month.portalShare, reason: "something_else" },
        },
      ],
    });
    await expect(getMonitoringMetrics(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );

    answer({
      ...metrics,
      months: [
        {
          ...month,
          portalShare: { ...month.portalShare, shareBasisPoints: 50.5 },
        },
      ],
    });
    await expect(getMonitoringMetrics(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("rejects a share given without the ERP order count it comes from", async () => {
    answer({
      ...metrics,
      months: [
        {
          ...month,
          portalShare: { ...month.portalShare, erpOrders: null },
        },
      ],
    });

    await expect(getMonitoringMetrics(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("rejects a month that is not YYYY-MM", async () => {
    answer({ ...metrics, months: [{ ...month, month: "2026-13" }] });

    await expect(getMonitoringMetrics(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it.each([400, 403, 500])(
    "reports status %i as an API error",
    async (status) => {
      server.use(http.get(metricsUrl, () => HttpResponse.json({}, { status })));

      const failure = await getMonitoringMetrics(client()).catch(
        (error: unknown) => error,
      );

      expect(failure).toBeInstanceOf(ApiError);
      expect((failure as ApiError).status).toBe(status);
    },
  );
});
