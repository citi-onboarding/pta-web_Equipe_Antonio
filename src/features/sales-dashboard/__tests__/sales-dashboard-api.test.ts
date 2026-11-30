import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError, ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { getOverdueCustomers } from "../api/get-overdue-customers";
import { getWeeklyRevenue } from "../api/get-weekly-revenue";

const apiOrigin = "http://localhost:3001";
const weeklyUrl = `${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`;
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;

const weeklyRevenue = {
  week: { start: "2026-11-16", end: "2026-11-22" },
  previousWeek: { start: "2026-11-09", end: "2026-11-15" },
  totalCents: 1_250_075,
  previousTotalCents: 980_000,
  bySeller: [
    { seller: "Seller Two", totalCents: 750_075, previousTotalCents: 0 },
    { seller: "Seller One", totalCents: 500_000, previousTotalCents: 980_000 },
  ],
  byState: [
    { state: "PE", totalCents: 1_250_075, previousTotalCents: 980_000 },
  ],
};

const overdueCustomers = {
  asOf: "2026-11-29",
  customers: [
    {
      customerCode: "C-0002",
      companyName: "Customer Two Ltd",
      seller: "Seller One",
      state: "PB",
      overdueCents: 30_000,
      maxDaysOverdue: 12,
      receivables: [
        {
          number: 77,
          amountCents: 30_000,
          dueOn: "2026-11-17",
          daysOverdue: 12,
        },
      ],
    },
  ],
};

type Received = { url: string; authorization: string | null };

function recordInto(received: Received[], body: JsonBodyType) {
  return ({ request }: { request: Request }) => {
    received.push({
      url: request.url,
      authorization: request.headers.get("Authorization"),
    });
    return HttpResponse.json(body);
  };
}

const client = () =>
  createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer session-token-1" }),
  });

describe("getWeeklyRevenue", () => {
  it("asks for the last closed week without weekStart and sends the session token", async () => {
    const received: Received[] = [];
    server.use(http.get(weeklyUrl, recordInto(received, weeklyRevenue)));

    await expect(getWeeklyRevenue(client())).resolves.toEqual(weeklyRevenue);
    expect(received).toEqual([
      { url: weeklyUrl, authorization: "Bearer session-token-1" },
    ]);
  });

  it("sends the chosen Monday as weekStart", async () => {
    const received: Received[] = [];
    server.use(http.get(weeklyUrl, recordInto(received, weeklyRevenue)));

    await getWeeklyRevenue(client(), "2026-11-16");

    expect(received.map((request) => request.url)).toEqual([
      `${weeklyUrl}?weekStart=2026-11-16`,
    ]);
  });

  it("reports a server error as an API error with its status", async () => {
    server.use(
      http.get(weeklyUrl, () => HttpResponse.json({}, { status: 500 })),
    );

    const failure = await getWeeklyRevenue(client()).catch(
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(500);
  });

  it("rejects a week whose dates are not civil dates", async () => {
    server.use(
      http.get(weeklyUrl, () =>
        HttpResponse.json({
          ...weeklyRevenue,
          week: { start: "2026-11-16T00:00:00Z", end: "2026-11-22" },
        }),
      ),
    );

    await expect(getWeeklyRevenue(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it("rejects totals that are not whole cents", async () => {
    server.use(
      http.get(weeklyUrl, () =>
        HttpResponse.json({ ...weeklyRevenue, totalCents: 12.5 }),
      ),
    );

    await expect(getWeeklyRevenue(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});

describe("getOverdueCustomers", () => {
  it("reads the overdue list with the session token", async () => {
    const received: Received[] = [];
    server.use(http.get(overdueUrl, recordInto(received, overdueCustomers)));

    await expect(getOverdueCustomers(client())).resolves.toEqual(
      overdueCustomers,
    );
    expect(received).toEqual([
      { url: overdueUrl, authorization: "Bearer session-token-1" },
    ]);
  });

  it("rejects an overdue amount sent as text", async () => {
    const [customer] = overdueCustomers.customers;
    server.use(
      http.get(overdueUrl, () =>
        HttpResponse.json({
          ...overdueCustomers,
          customers: [{ ...customer, overdueCents: "30000" }],
        }),
      ),
    );

    await expect(getOverdueCustomers(client())).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});
