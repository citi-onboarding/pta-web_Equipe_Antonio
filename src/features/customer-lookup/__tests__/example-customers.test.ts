import { describe, expect, it } from "vitest";

import { ApiError } from "@/shared/lib/api/errors";
import { addDays, todayInRecife } from "@/shared/lib/civil-date";
import { server } from "@/shared/testing/msw/server";

import { createExampleCustomerLookupSource } from "../api/customer-lookup-source";
import { getExampleCustomers } from "../api/example-customers";
import {
  customerRecordSchema,
  customerSearchResultSchema,
} from "../types/customer-lookup";

const now = Date.parse("2026-11-29T15:00:00Z");
const sellerSource = () =>
  createExampleCustomerLookupSource("SELLER", () => now);
const managerSource = () =>
  createExampleCustomerLookupSource("MANAGER", () => now);

describe("example customer source", () => {
  it("returns a former seller's issued title even when paid after transfer", async () => {
    const source = sellerSource();
    await expect(source.searchCustomers("vagalume")).resolves.toMatchObject({
      customers: [
        expect.objectContaining({ code: "EX-C-9009", seller: "Nilo Serafim" }),
      ],
    });
    const full = await managerSource().getCustomer("EX-C-9009");
    const [afterTransfer, beforeTransfer] = full.titles;
    expect(afterTransfer!.number).toBe(9_900_010);
    expect(beforeTransfer!.number).toBe(9_900_009);
    const record = await source.getCustomer("EX-C-9009");
    expect(record).toMatchObject({
      access: "FORMER_SELLER",
      creditLimitCents: null,
      openCents: null,
      overdueCents: null,
      availableCents: null,
      overdueReceivables: null,
      newOrder: null,
      titles: [beforeTransfer],
    });
    expect(beforeTransfer!.paidOn).not.toBeNull();
    expect(beforeTransfer!.paidOn! > afterTransfer!.issuedOn).toBe(true);
  });

  it("denies ADMIN sample customer reads without exposing records", async () => {
    const source = createExampleCustomerLookupSource("ADMIN", () => now);
    await expect(source.searchCustomers("pitanga")).rejects.toMatchObject({
      status: 403,
    });
    await expect(source.getCustomer("EX-C-9001")).rejects.toMatchObject({
      status: 403,
    });
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "returns FULL with both pre- and post-transfer titles for %s, newest first",
    async (role) => {
      const source = createExampleCustomerLookupSource(role, () => now);
      const record = await source.getCustomer("EX-C-9009");
      expect(record.access).toBe("FULL");
      expect(record.titles).toHaveLength(2);
      const [newer, older] = record.titles;
      expect(newer!.issuedOn > older!.issuedOn).toBe(true);
      expect(newer!.paidOn).toBeNull();
      expect(older!.paidOn).not.toBeNull();
    },
  );

  it.each([
    "2026-11-29T15:00:00Z",
    "2026-12-08T15:00:00Z",
    "2026-12-22T15:00:00Z",
  ])("derives every FULL sample's credit from its titles on %s", (iso) => {
    const records = getExampleCustomers(Date.parse(iso));
    for (const record of records) {
      if (record.access !== "FULL") continue;
      const unpaid = record.titles.filter((title) => title.paidOn === null);
      const overdue = unpaid.filter((title) => title.dueOn < record.asOf);
      const sum = (titles: typeof unpaid) =>
        titles.reduce((total, title) => total + title.amountCents, 0);
      expect(
        sum(unpaid.filter((title) => title.dueOn >= record.asOf)),
        record.code,
      ).toBe(record.openCents);
      expect(sum(overdue), record.code).toBe(record.overdueCents);
      expect(
        record.overdueReceivables.map(({ number, amountCents, dueOn }) => ({
          number,
          amountCents,
          dueOn,
        })),
        record.code,
      ).toEqual(
        overdue.map(({ number, amountCents, dueOn }) => ({
          number,
          amountCents,
          dueOn,
        })),
      );
      const order = [...record.titles].sort(
        (left, right) =>
          right.issuedOn.localeCompare(left.issuedOn) ||
          right.number - left.number,
      );
      expect(record.titles, record.code).toEqual(order);
    }
    expect(
      records.some(
        (record) =>
          record.access === "FULL" &&
          record.titles.length === 0 &&
          record.openCents === 0,
      ),
    ).toBe(true);
  });

  it("validates every invented record and summary, including records beyond the result cap", () => {
    const records = getExampleCustomers(now);
    expect(records.length).toBeGreaterThan(20);
    for (const record of records) {
      expect(customerRecordSchema.safeParse(record).success).toBe(true);
      expect(
        customerSearchResultSchema.safeParse({
          customers: [
            {
              ...record,
              hasOverdue: (record.overdueReceivables?.length ?? 0) > 0,
            },
          ],
        }).success,
      ).toBe(true);
      expect(record.code).toMatch(/^EX-C-9\d{3}$/);
      expect(record.cnpj.replace(/\D/g, "")).toHaveLength(14);
    }
    expect(new Set(records.map((record) => record.code)).size).toBe(
      records.length,
    );
  });

  it("searches and opens examples without making any HTTP request", async () => {
    const requests: string[] = [];
    const capture = ({ request }: { request: Request }) =>
      requests.push(request.url);
    server.events.on("request:start", capture);
    try {
      const source = sellerSource();
      await expect(source.searchCustomers("pitanga")).resolves.toMatchObject({
        customers: [expect.objectContaining({ code: "EX-C-9001" })],
      });
      await expect(source.getCustomer("EX-C-9001")).resolves.toHaveProperty(
        "code",
        "EX-C-9001",
      );
      expect(requests).toEqual([]);
    } finally {
      server.events.removeListener("request:start", capture);
    }
  });

  it.each(["SELLER", "MANAGER", "FINANCE"] as const)(
    "finds the invented Pitanga customer for %s",
    async (role) => {
      const source = createExampleCustomerLookupSource(role, () => now);
      expect(source.kind).toBe("example");
      await expect(source.searchCustomers("pitanga")).resolves.toEqual({
        customers: [
          expect.objectContaining({
            code: "EX-C-9001",
            companyName: "Obras Pitanga Ltda",
            seller: "Marina Teixeira",
          }),
        ],
      });
    },
  );

  it.each(["PITANGA", "pítânga", "  pitanga  "])(
    "normalizes name search %j",
    async (search) => {
      await expect(
        sellerSource().searchCustomers(search),
      ).resolves.toMatchObject({
        customers: [expect.objectContaining({ code: "EX-C-9001" })],
      });
    },
  );

  it("matches an accented search against the accented invented company", async () => {
    await expect(
      managerSource().searchCustomers("ELÉTRICA"),
    ).resolves.toMatchObject({
      customers: expect.arrayContaining([
        expect.objectContaining({
          companyName: expect.stringContaining("Elétrica"),
        }),
      ]),
    });
  });

  it("finds the accented invented name when typed without accents", async () => {
    await expect(
      managerSource().searchCustomers("eletrica"),
    ).resolves.toMatchObject({
      customers: [
        expect.objectContaining({ companyName: "Elétrica Zimbro Ltda" }),
      ],
    });
  });

  it.each(["ex-c-9001", "9001"])(
    "matches code fragments %s",
    async (search) => {
      await expect(
        sellerSource().searchCustomers(search),
      ).resolves.toMatchObject({
        customers: [expect.objectContaining({ code: "EX-C-9001" })],
      });
    },
  );

  it("matches CNPJ digits with and without punctuation but never strips letters", async () => {
    const source = sellerSource();
    await expect(
      source.searchCustomers("pitanga").then(async ({ customers }) => {
        expect(customers).toHaveLength(1);
        const digits = customers[0].cnpj.replace(/\D/g, "");
        const formatted = `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
        for (const search of [digits, formatted, `  ${formatted}  `]) {
          expect(await source.searchCustomers(search)).toMatchObject({
            customers: [expect.objectContaining({ code: "EX-C-9001" })],
          });
        }
        expect(await source.searchCustomers(`x${digits}`)).toEqual({
          customers: [],
        });
        return true;
      }),
    ).resolves.toBe(true);
  });

  it.each(["", "a", " a ", "x".repeat(101)])(
    "rejects an out-of-range trimmed search %j with status 400",
    async (search) => {
      const response = sellerSource().searchCustomers(search);
      await expect(response).rejects.toBeInstanceOf(ApiError);
      await expect(response).rejects.toHaveProperty("status", 400);
    },
  );

  it.each(["zz", "x".repeat(100)])(
    "accepts a boundary-length search %j",
    async (search) => {
      await expect(sellerSource().searchCustomers(search)).resolves.toEqual({
        customers: [],
      });
    },
  );

  it("sorts results by company name and caps them at 20", async () => {
    await expect(
      managerSource()
        .searchCustomers("EX-C-9")
        .then(({ customers }) => {
          expect(customers).toHaveLength(20);
          const names = customers.map((customer) => customer.companyName);
          expect(names).toEqual(
            [...names].sort((left, right) =>
              left.localeCompare(right, "pt-BR"),
            ),
          );
          expect(
            customerSearchResultSchema.safeParse({ customers }).success,
          ).toBe(true);
          return true;
        }),
    ).resolves.toBe(true);
  });

  it("limits SELLER results to the fixed invented portfolio", async () => {
    await expect(
      sellerSource()
        .searchCustomers("EX-C-9")
        .then(({ customers }) => {
          expect(customers).toHaveLength(20);
          expect(
            customers.every(
              (customer) => customer.seller === "Marina Teixeira",
            ),
          ).toBe(true);
          return true;
        }),
    ).resolves.toBe(true);
    await expect(sellerSource().searchCustomers("EX-C-9999")).resolves.toEqual({
      customers: [],
    });
  });

  it("rejects a foreign portfolio with 403 and an unknown code with 404", async () => {
    const foreign = sellerSource().getCustomer("EX-C-9999");
    await expect(foreign).rejects.toBeInstanceOf(ApiError);
    await expect(foreign).rejects.toHaveProperty("status", 403);
    const unknown = sellerSource().getCustomer("C9888");
    await expect(unknown).rejects.toBeInstanceOf(ApiError);
    await expect(unknown).rejects.toHaveProperty("status", 404);
  });

  it.each(["MANAGER", "FINANCE"] as const)(
    "allows %s to search and open other portfolios",
    async (role) => {
      const source = createExampleCustomerLookupSource(role, () => now);
      await expect(source.searchCustomers("EX-C-9999")).resolves.toMatchObject({
        customers: [expect.objectContaining({ code: "EX-C-9999" })],
      });
      await expect(source.getCustomer("EX-C-9999")).resolves.toMatchObject({
        code: "EX-C-9999",
        seller: expect.not.stringMatching(/^Marina Teixeira$/),
      });
    },
  );

  it.each(["2026-11-30T02:30:00Z", "2026-11-30T03:30:00Z"])(
    "derives Pitanga's overdue date from Recife at %s",
    async (instant) => {
      const timestamp = Date.parse(instant);
      const source = createExampleCustomerLookupSource(
        "SELLER",
        () => timestamp,
      );
      await expect(source.getCustomer("EX-C-9001")).resolves.toMatchObject({
        code: "EX-C-9001",
        creditLimitCents: 5_000_000,
        openCents: 1_800_000,
        overdueCents: 600_000,
        availableCents: 2_600_000,
        asOf: todayInRecife(timestamp),
        overdueReceivables: [
          expect.objectContaining({
            dueOn: addDays(todayInRecife(timestamp), -12),
            daysOverdue: 12,
            amountCents: 600_000,
          }),
        ],
      });
    },
  );

  it.each([
    [
      "EX-C-9002",
      {
        status: "BLOQUEADO",
        overdueReceivables: [],
        newOrder: { allowed: false, reasons: ["CUSTOMER_BLOCKED"] },
      },
    ],
    [
      "EX-C-9003",
      {
        status: "INATIVO",
        overdueReceivables: [],
        newOrder: { allowed: false, reasons: ["CUSTOMER_INACTIVE"] },
      },
    ],
    [
      "EX-C-9004",
      {
        status: "BLOQUEADO",
        newOrder: {
          allowed: false,
          reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED"],
        },
      },
    ],
    [
      "EX-C-9005",
      {
        status: "ATIVO",
        overdueReceivables: [],
        newOrder: { allowed: true, reasons: [] },
      },
    ],
    ["EX-C-9006", { availableCents: expect.any(Number) }],
    [
      "EX-C-9007",
      {
        status: "ATIVO",
        openCents: 1_800_000,
        overdueCents: 0,
        availableCents: 3_200_000,
        overdueReceivables: [],
        newOrder: { allowed: true, reasons: [] },
      },
    ],
    [
      "EX-C-9010",
      {
        companyName: "Redes Guapuruvu Ltda",
        status: "ATIVO",
        titles: [],
        openCents: 0,
        overdueCents: 0,
        availableCents: 5_000_000,
        overdueReceivables: [],
        newOrder: { allowed: true, reasons: [] },
      },
    ],
  ] as const)(
    "provides a contract-valid sample state for %s",
    async (code, expected) => {
      await expect(
        managerSource()
          .getCustomer(code)
          .then((record) => {
            expect(customerRecordSchema.safeParse(record).success).toBe(true);
            expect(record).toMatchObject(expected);
            if (code === "EX-C-9004" && record.access === "FULL")
              expect(record.overdueReceivables.length).toBeGreaterThan(0);
            if (code === "EX-C-9006")
              expect(record.availableCents).toBeLessThan(0);
            return true;
          }),
      ).resolves.toBe(true);
    },
  );

  it("validates every sample summary and the corresponding records", async () => {
    const source = managerSource();
    await expect(
      source.searchCustomers("EX-C-9").then(async (result) => {
        expect(result.customers).toHaveLength(20);
        expect(customerSearchResultSchema.safeParse(result).success).toBe(true);
        for (const summary of result.customers) {
          expect(summary.code).toMatch(/^EX-C-9\d{3}$/);
          expect(summary.cnpj.replace(/\D/g, "")).toHaveLength(14);
          const record = await source.getCustomer(summary.code);
          expect(customerRecordSchema.safeParse(record).success).toBe(true);
          expect({
            ...record,
            hasOverdue: (record.overdueReceivables?.length ?? 0) > 0,
          }).toMatchObject(summary);
        }
        return true;
      }),
    ).resolves.toBe(true);
  });

  it("gives every invented record a data time", () => {
    for (const record of getExampleCustomers(now)) {
      expect(record.dataAsOf).toEqual(expect.any(String));
    }
  });

  it.each([
    ["SELLER", "EX-C-9001"],
    ["MANAGER", "EX-C-9999"],
    ["FINANCE", "EX-C-9999"],
  ] as const)(
    "refreshes a sample permitted to %s without any HTTP request",
    async (role, code) => {
      const requests: string[] = [];
      const capture = ({ request }: { request: Request }) =>
        requests.push(request.url);
      server.events.on("request:start", capture);
      try {
        const source = createExampleCustomerLookupSource(role, () => now);
        await expect(source.refreshCustomer(code)).resolves.toMatchObject({
          code,
          dataAsOf: new Date(now).toISOString(),
          refreshedAt: new Date(now).toISOString(),
        });
        expect(requests).toEqual([]);
      } finally {
        server.events.removeListener("request:start", capture);
      }
    },
  );

  it.each(["EX-C-9999", "C9888"])(
    "refuses a seller refresh of %s as not found",
    async (code) => {
      const refresh = sellerSource().refreshCustomer(code);
      await expect(refresh).rejects.toBeInstanceOf(ApiError);
      await expect(refresh).rejects.toMatchObject({ status: 404 });
    },
  );
});
