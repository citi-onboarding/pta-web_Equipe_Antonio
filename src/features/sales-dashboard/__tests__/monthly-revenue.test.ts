import { http, HttpResponse } from "msw";
import { assert, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import {
  createApiSalesDashboardSource,
  createExampleSalesDashboardSource,
} from "../api/sales-dashboard-source";
import { isNotCovered } from "../lib/week-coverage";
import {
  monthDetailQueryOptions,
  monthlyRevenueQueryOptions,
} from "../queries/sales-dashboard-queries";
import {
  monthDetailSchema,
  monthlyRevenueSchema,
} from "../types/sales-dashboard";

const baseUrl = "http://localhost:3001/gateway/";
const monthlyUrl = `${baseUrl}api/v1/sales-dashboard/monthly-revenue`;
const detailUrl = `${monthlyUrl}/2025-03`;
const authorization = "Bearer monthly-test-session";

const apiSource = () =>
  createApiSalesDashboardSource(
    createApiClient({
      baseUrl,
      getAuthHeaders: () => ({ Authorization: authorization }),
    }),
  );

const decemberInRecife = Date.UTC(2026, 11, 6, 15);
const sampleSource = (now = decemberInRecife) =>
  createExampleSalesDashboardSource(() => now);

const months = [
  { month: "2025-01", totalCents: null, previousYearCents: null },
  { month: "2025-02", totalCents: 0, previousYearCents: null },
  { month: "2025-03", totalCents: -1_250, previousYearCents: null },
];

const series = {
  currentMonth: "2025-03",
  currentMonthPartial: true,
  coverageStart: "2025-02-12",
  historyPending: null,
  months,
};

const detail = {
  month: "2025-03",
  totalCents: -1_250,
  bySeller: [{ seller: "Example Seller", totalCents: -1_250 }],
  byCategory: [{ category: "Sem categoria", totalCents: -1_250 }],
};

describe("monthly revenue response schemas", () => {
  it("preserves missing amounts, covered zeros, and signed integer cents", () => {
    expect(monthlyRevenueSchema.parse(series)).toEqual(series);
  });

  it.each([
    [
      "an invalid month",
      { months: [{ ...months[0], month: "2025-13" }, ...months.slice(1)] },
    ],
    ["an invalid current month", { currentMonth: "25-03" }],
    ["a closed current month", { currentMonthPartial: false }],
    ["coverage before January 2025", { coverageStart: "2024-12-31" }],
    ["a non-civil coverage date", { coverageStart: "2025-02-12T00:00:00Z" }],
    [
      "a total before coverage",
      { months: [{ ...months[0], totalCents: 0 }, ...months.slice(1)] },
    ],
    [
      "a missing covered total",
      { months: [months[0], { ...months[1], totalCents: null }, months[2]] },
    ],
    [
      "a comparison before the series starts",
      {
        months: [...months.slice(0, 2), { ...months[2], previousYearCents: 0 }],
      },
    ],
    ["a missing pending count", { historyPending: undefined }],
    ["a negative pending count", { historyPending: -1 }],
    ["a fractional pending count", { historyPending: 1.5 }],
    ["an empty series", { months: [] }],
    ["a missing first month", { months: months.slice(1) }],
    ["an internal calendar gap", { months: [months[0], months[2]] }],
    ["out-of-order months", { months: [months[1], months[0], months[2]] }],
    ["a repeated month", { months: [months[0], months[0], months[2]] }],
    [
      "a final month that differs from the current month",
      { currentMonth: "2025-04" },
    ],
    [
      "a string amount",
      {
        months: [...months.slice(0, 2), { ...months[2], totalCents: "-1250" }],
      },
    ],
    [
      "a fractional amount",
      { months: [...months.slice(0, 2), { ...months[2], totalCents: -1.5 }] },
    ],
    [
      "a missing comparison field",
      {
        months: [
          ...months.slice(0, 2),
          { month: "2025-03", totalCents: -1_250 },
        ],
      },
    ],
  ])("rejects a series with %s", (_case, changes) => {
    expect(
      monthlyRevenueSchema.safeParse({
        ...series,
        ...changes,
      }).success,
    ).toBe(false);
  });

  it.each([detail, { ...detail, bySeller: [], byCategory: null }])(
    "accepts the detail contract with categories $byCategory",
    (body) => {
      expect(monthDetailSchema.parse(body)).toEqual(body);
    },
  );

  it.each([
    ["a missing breakdown", { byCategory: undefined }],
    ["an absent seller list", { bySeller: null }],
    ["a null total", { totalCents: null }],
    [
      "a string seller amount",
      { bySeller: [{ seller: "Example Seller", totalCents: "-1250" }] },
    ],
    [
      "a fractional category amount",
      { byCategory: [{ category: "Cabos", totalCents: 0.5 }] },
    ],
    ["an invalid month", { month: "2025-00" }],
  ])("rejects a detail with %s", (_case, changes) => {
    expect(
      monthDetailSchema.safeParse({
        ...detail,
        ...changes,
      }).success,
    ).toBe(false);
  });
});

describe("monthly revenue API source", () => {
  it("requests the exact series and detail URLs with the session header", async () => {
    const received: { url: string; authorization: string | null }[] = [];
    function reply(body: typeof series | typeof detail) {
      return ({ request }: { request: Request }) => {
        received.push({
          url: request.url,
          authorization: request.headers.get("Authorization"),
        });
        return HttpResponse.json(body);
      };
    }
    server.use(
      http.get(monthlyUrl, reply(series)),
      http.get(detailUrl, reply(detail)),
    );
    const source = apiSource();

    expect(await source.getMonthlyRevenue()).toEqual(series);
    expect(await source.getMonthDetail("2025-03")).toEqual(detail);
    expect(received).toEqual([
      { url: monthlyUrl, authorization },
      { url: detailUrl, authorization },
    ]);
  });

  it("rejects an invalid series at the API boundary", async () => {
    server.use(
      http.get(monthlyUrl, () => HttpResponse.json({ ...series, months: [] })),
    );
    const source = apiSource();

    await expect(source.getMonthlyRevenue()).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it.each([
    ["an unexpected month", { ...detail, month: "2025-02" }],
    ["an invalid amount", { ...detail, totalCents: "-1250" }],
  ])("rejects detail with %s at the API boundary", async (_case, body) => {
    server.use(http.get(detailUrl, () => HttpResponse.json(body)));
    const source = apiSource();

    await expect(source.getMonthDetail("2025-03")).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });
});

describe("monthly revenue sample source", () => {
  it("generates a validated chronological series with prior-year comparisons", async () => {
    const source = sampleSource();
    const sample = await source.getMonthlyRevenue();

    expect(monthlyRevenueSchema.parse(sample)).toEqual(sample);
    expect(sample).toMatchObject({
      currentMonth: "2026-12",
      currentMonthPartial: true,
      coverageStart: "2025-01-01",
      historyPending: 12,
    });
    expect(sample.months).toHaveLength(24);
    for (const [index, entry] of sample.months.entries()) {
      expect(entry.month).toBe(
        `${2025 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`,
      );
      expect(entry.totalCents).toBeTypeOf("number");
      expect(entry.previousYearCents).toBe(
        sample.months[index - 12]?.totalCents ?? null,
      );
    }
    expect(await source.getMonthlyRevenue()).toEqual(sample);
  });

  it("uses validated, ordered breakdowns with fictitious sellers throughout coverage", async () => {
    const source = sampleSource();
    const sample = await source.getMonthlyRevenue();

    const fictitiousSellers = ["Lívia Prado", "Otávio Ramos", "Sofia Cardoso"];
    for (const { month, totalCents } of sample.months) {
      const monthlyDetail = await source.getMonthDetail(month);
      expect(monthDetailSchema.parse(monthlyDetail)).toEqual(monthlyDetail);
      expect(monthlyDetail).toMatchObject({ month, totalCents });
      expect(monthlyDetail.bySeller.length).toBeGreaterThan(0);
      for (const { seller } of monthlyDetail.bySeller) {
        expect(fictitiousSellers).toContain(seller);
      }
      if (month < "2026-10") {
        expect(monthlyDetail.byCategory?.[0]?.category).toBe("Cabos");
      } else {
        expect(monthlyDetail.byCategory).toBeNull();
      }
      for (const breakdown of [
        monthlyDetail.bySeller,
        monthlyDetail.byCategory,
      ]) {
        if (breakdown === null) continue;
        const amounts = breakdown.map((row) => row.totalCents);
        expect(amounts).toEqual([...amounts].sort((a, b) => b - a));
        expect(amounts.reduce((sum, cents) => sum + cents, 0)).toBe(totalCents);
      }
    }
  });

  it.each([
    ["2026-11", Date.UTC(2026, 11, 1, 2), 23],
    ["2027-03", Date.UTC(2027, 2, 15, 15), 27],
  ])("ends the series in Recife month %s", async (month, now, count) => {
    const sample = await sampleSource(now).getMonthlyRevenue();

    expect(sample.currentMonth).toBe(month);
    expect(sample.months).toHaveLength(count);
    expect(sample.months[0].month).toBe("2025-01");
    expect(sample.months.at(-1)?.month).toBe(month);
  });

  it.each(["2024-12", "2027-01"])(
    "refuses sample month %s outside the series",
    async (month) => {
      const source = sampleSource();

      const failure: unknown = await source
        .getMonthDetail(month)
        .catch((error: unknown) => error);
      assert.instanceOf(failure, Error);
      expect(isNotCovered(failure)).toBe(true);
    },
  );
});

describe("monthly revenue query options", () => {
  it.each([
    ["API", apiSource],
    ["example", sampleSource],
  ])(
    "isolates the %s series and each detail by source and month",
    (_label, makeSource) => {
      const source = makeSource();

      expect(monthlyRevenueQueryOptions(source).queryKey).toEqual([
        "sales-dashboard",
        source.kind,
        "monthly-revenue",
      ]);
      for (const month of ["2025-03", "2025-04"]) {
        expect(monthDetailQueryOptions(source, month).queryKey).toEqual([
          "sales-dashboard",
          source.kind,
          "month-detail",
          month,
        ]);
      }
    },
  );

  it("requests a month reported as not covered only once", async () => {
    let requests = 0;
    server.use(
      http.get(detailUrl, () => {
        requests += 1;
        return HttpResponse.json({ reason: "not_covered" }, { status: 400 });
      }),
    );
    const queryClient = createQueryClient();
    queryClient.setDefaultOptions({
      queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
    });
    const options = monthDetailQueryOptions(apiSource(), "2025-03");

    try {
      await expect(queryClient.fetchQuery(options)).rejects.toMatchObject({
        status: 400,
        body: { reason: "not_covered" },
      });
      expect(requests).toBe(1);
    } finally {
      queryClient.clear();
    }
  });
});
