import { describe, expect, it } from "vitest";

import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";

import {
  refreshedCustomerRecordSchema,
  customerRecordSchema,
  customerSearchResultSchema,
  customerStatusSchema,
  customerSummarySchema,
  newOrderReasonSchema,
  overdueReceivableSchema,
} from "../types/customer-lookup";
import {
  customerListItemFixture,
  customerRecordFixture,
  customerSummaryFixture,
  overdueReceivableFixture,
} from "./customer-fixtures";

describe("customer statuses and order reasons", () => {
  it.each(["ATIVO", "BLOQUEADO", "INATIVO"])("accepts status %s", (status) => {
    expect(customerStatusSchema.parse(status)).toBe(status);
  });

  it.each(["ATIVADO", "active", "", null, 1])("rejects status %j", (status) => {
    expect(customerStatusSchema.safeParse(status).success).toBe(false);
  });

  it.each(["OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED", "CUSTOMER_INACTIVE"])(
    "accepts reason %s",
    (reason) => expect(newOrderReasonSchema.parse(reason)).toBe(reason),
  );

  it.each(["OVERDUE", "", null, 1])("rejects reason %j", (reason) => {
    expect(newOrderReasonSchema.safeParse(reason).success).toBe(false);
  });
});

describe("customer search contract", () => {
  it("preserves every received summary field and leading-zero code", () => {
    const summary = { ...customerSummaryFixture(), code: "C0007" };
    expect(customerSummarySchema.parse(summary)).toEqual(summary);
    const item = { ...summary, hasOverdue: true };
    expect(customerSearchResultSchema.parse({ customers: [item] })).toEqual({
      customers: [item],
    });
  });

  it.each(Object.keys(customerSummaryFixture()))(
    "requires summary field %s",
    (field) => {
      const summary: Record<string, unknown> = customerListItemFixture();
      delete summary[field];
      expect(customerSummarySchema.safeParse(summary).success).toBe(false);
      expect(
        customerSearchResultSchema.safeParse({ customers: [summary] }).success,
      ).toBe(false);
    },
  );

  it.each(Object.keys(customerSummaryFixture()))(
    "rejects a non-string summary field %s",
    (field) => {
      expect(
        customerSummarySchema.safeParse({
          ...customerSummaryFixture(),
          [field]: 42,
        }).success,
      ).toBe(false);
    },
  );

  it.each([
    {},
    { customers: null },
    { customers: {} },
    { customers: "invalid" },
  ])("rejects an invalid search envelope %j", (body) =>
    expect(customerSearchResultSchema.safeParse(body).success).toBe(false),
  );

  it.each([0, 19, 20])("accepts %i results", (count) => {
    const customers = Array.from({ length: count }, () =>
      customerListItemFixture(),
    );
    expect(customerSearchResultSchema.parse({ customers })).toEqual({
      customers,
    });
  });

  it("rejects more than 20 results instead of silently truncating the answer", () => {
    const customers = Array.from({ length: 21 }, () =>
      customerListItemFixture(),
    );
    expect(customerSearchResultSchema.safeParse({ customers }).success).toBe(
      false,
    );
  });
});

describe("customer record contract", () => {
  const title = {
    number: 42,
    amountCents: 800_000,
    issuedOn: "2026-11-17",
    dueOn: "2026-12-17",
    paidOn: "2026-11-27",
  };

  it("accepts FULL with the new discriminator and title list", () => {
    const record = {
      ...customerRecordFixture(),
      access: "FULL",
      titles: [title],
    };
    expect(customerRecordSchema.parse(record)).toEqual(record);
  });

  it("accepts FORMER_SELLER with exactly six null sensitive fields", () => {
    const record = {
      ...customerRecordFixture(),
      access: "FORMER_SELLER",
      titles: [title],
      creditLimitCents: null,
      openCents: null,
      overdueCents: null,
      availableCents: null,
      overdueReceivables: null,
      newOrder: null,
    };
    expect(customerRecordSchema.parse(record)).toEqual(record);
  });

  it("rejects missing access and mismatched sensitive fields", () => {
    const full = { ...customerRecordFixture(), access: "FULL", titles: [] };
    const former = {
      ...full,
      access: "FORMER_SELLER",
      creditLimitCents: null,
      openCents: null,
      overdueCents: null,
      availableCents: null,
      overdueReceivables: null,
      newOrder: null,
    };
    const missingAccess: Record<string, unknown> = { ...full };
    delete missingAccess.access;
    expect(customerRecordSchema.safeParse(missingAccess).success).toBe(false);
    expect(
      customerRecordSchema.safeParse({ ...full, creditLimitCents: null })
        .success,
    ).toBe(false);
    expect(
      customerRecordSchema.safeParse({ ...former, creditLimitCents: 1 })
        .success,
    ).toBe(false);
    expect(
      customerRecordSchema.safeParse({
        ...former,
        newOrder: { allowed: false, reasons: [] },
      }).success,
    ).toBe(false);
  });

  it.each(["issuedOn", "dueOn", "paidOn"])(
    "rejects an invalid %s date in a returned title",
    (field) => {
      expect(
        customerRecordSchema.safeParse({
          ...customerRecordFixture(),
          access: "FULL",
          titles: [{ ...title, [field]: "2026-02-29" }],
        }).success,
      ).toBe(false);
    },
  );

  it("rejects fractional and missing title fields", () => {
    for (const invalid of [
      { ...title, number: 1.5 },
      { ...title, amountCents: 1.5 },
      { ...title, paidOn: undefined },
    ]) {
      expect(
        customerRecordSchema.safeParse({
          ...customerRecordFixture(),
          access: "FULL",
          titles: [invalid],
        }).success,
      ).toBe(false);
    }
  });

  it("preserves the complete valid record", () => {
    const record = customerRecordFixture();
    expect(customerRecordSchema.parse(record)).toEqual(record);
  });

  it.each(Object.keys(customerRecordFixture()))(
    "requires record field %s",
    (field) => {
      const record: Record<string, unknown> = customerRecordFixture();
      delete record[field];
      expect(customerRecordSchema.safeParse(record).success).toBe(false);
    },
  );

  it.each(["creditLimitCents", "openCents", "overdueCents", "availableCents"])(
    "requires whole numeric cents for %s",
    (field) => {
      for (const value of [1.5, "100", null]) {
        expect(
          customerRecordSchema.safeParse({
            ...customerRecordFixture(),
            [field]: value,
          }).success,
        ).toBe(false);
      }
    },
  );

  it.each([1, -50_000])(
    "accepts server available cents %i without recalculating",
    (availableCents) => {
      const record = { ...customerRecordFixture(), availableCents };
      expect(customerRecordSchema.parse(record)).toEqual(record);
    },
  );

  it.each([
    "29/11/2026",
    "2026-11-29T00:00:00Z",
    "2026-02-29",
    "2026-13-01",
    "",
  ])("rejects an invalid as-of civil date %j", (asOf) =>
    expect(
      customerRecordSchema.safeParse({ ...customerRecordFixture(), asOf })
        .success,
    ).toBe(false),
  );

  it("rejects a non-array title list and malformed order data", () => {
    for (const patch of [
      { overdueReceivables: {} },
      { newOrder: null },
      { newOrder: { reasons: [] } },
      { newOrder: { allowed: false } },
      { newOrder: { allowed: "false", reasons: ["OVERDUE_RECEIVABLES"] } },
      { newOrder: { allowed: false, reasons: "OVERDUE_RECEIVABLES" } },
    ]) {
      expect(
        customerRecordSchema.safeParse({ ...customerRecordFixture(), ...patch })
          .success,
      ).toBe(false);
    }
  });
});

describe("overdue receivable contract", () => {
  it.each(["2026-11-30", "2026-12-01", "2028-02-29"])(
    "preserves civil date %s",
    (dueOn) => {
      const title = { ...overdueReceivableFixture(), dueOn };
      expect(overdueReceivableSchema.parse(title)).toEqual(title);
    },
  );

  it.each(Object.keys(overdueReceivableFixture()))(
    "requires title field %s",
    (field) => {
      const title: Record<string, unknown> = overdueReceivableFixture();
      delete title[field];
      expect(overdueReceivableSchema.safeParse(title).success).toBe(false);
    },
  );

  it.each(["number", "amountCents", "daysOverdue"])(
    "requires an integer for title field %s",
    (field) => {
      for (const value of [1.5, "12", null]) {
        const title = { ...overdueReceivableFixture(), [field]: value };
        expect(overdueReceivableSchema.safeParse(title).success).toBe(false);
        expect(
          customerRecordSchema.safeParse({
            ...customerRecordFixture(),
            overdueReceivables: [title],
          }).success,
        ).toBe(false);
      }
    },
  );

  it.each([
    "29/11/2026",
    "2026-11-17T00:00:00Z",
    "2026-02-29",
    "2026-11-31",
    "",
  ])("rejects an invalid due civil date %j", (dueOn) => {
    const title = { ...overdueReceivableFixture(), dueOn };
    expect(overdueReceivableSchema.safeParse(title).success).toBe(false);
    expect(
      customerRecordSchema.safeParse({
        ...customerRecordFixture(),
        overdueReceivables: [title],
      }).success,
    ).toBe(false);
  });
});

const consistentCases = [
  { status: "ATIVO", overdue: false, reasons: [] },
  { status: "ATIVO", overdue: true, reasons: ["OVERDUE_RECEIVABLES"] },
  { status: "BLOQUEADO", overdue: false, reasons: ["CUSTOMER_BLOCKED"] },
  {
    status: "BLOQUEADO",
    overdue: true,
    reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED"],
  },
  { status: "INATIVO", overdue: false, reasons: ["CUSTOMER_INACTIVE"] },
  {
    status: "INATIVO",
    overdue: true,
    reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_INACTIVE"],
  },
];

describe("server order eligibility consistency", () => {
  it.each(consistentCases)(
    "accepts status $status with overdue=$overdue and exact reasons",
    ({ status, overdue, reasons }) => {
      const record = {
        ...customerRecordFixture(),
        status,
        overdueReceivables: overdue ? [overdueReceivableFixture()] : [],
        newOrder: { allowed: reasons.length === 0, reasons },
      };
      expect(customerRecordSchema.parse(record)).toEqual(record);
    },
  );

  it.each(consistentCases)(
    "rejects inverted allowed for status $status with overdue=$overdue",
    ({ status, overdue, reasons }) => {
      expect(
        customerRecordSchema.safeParse({
          ...customerRecordFixture(),
          status,
          overdueReceivables: overdue ? [overdueReceivableFixture()] : [],
          newOrder: { allowed: reasons.length !== 0, reasons },
        }).success,
      ).toBe(false);
    },
  );

  it.each([
    { status: "BLOQUEADO", overdue: false, reasons: [] },
    { status: "INATIVO", overdue: false, reasons: [] },
    { status: "ATIVO", overdue: false, reasons: ["CUSTOMER_BLOCKED"] },
    { status: "ATIVO", overdue: false, reasons: ["CUSTOMER_INACTIVE"] },
    { status: "ATIVO", overdue: true, reasons: [] },
    { status: "ATIVO", overdue: false, reasons: ["OVERDUE_RECEIVABLES"] },
    { status: "BLOQUEADO", overdue: true, reasons: ["CUSTOMER_BLOCKED"] },
    { status: "INATIVO", overdue: true, reasons: ["OVERDUE_RECEIVABLES"] },
    {
      status: "BLOQUEADO",
      overdue: false,
      reasons: ["CUSTOMER_BLOCKED", "CUSTOMER_INACTIVE"],
    },
    { status: "ATIVO", overdue: true, reasons: ["UNKNOWN"] },
  ])(
    "rejects mismatched status/title reasons: $status, overdue=$overdue, $reasons",
    ({ status, overdue, reasons }) => {
      expect(
        customerRecordSchema.safeParse({
          ...customerRecordFixture(),
          status,
          overdueReceivables: overdue ? [overdueReceivableFixture()] : [],
          newOrder: { allowed: reasons.length === 0, reasons },
        }).success,
      ).toBe(false);
    },
  );

  it.each([
    ["CUSTOMER_BLOCKED", "OVERDUE_RECEIVABLES"],
    ["OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED", "CUSTOMER_BLOCKED"],
    ["OVERDUE_RECEIVABLES", "OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED"],
  ])("rejects unordered or duplicate reasons %j", (...reasons) => {
    expect(
      customerRecordSchema.safeParse({
        ...customerRecordFixture(),
        status: "BLOQUEADO",
        newOrder: { allowed: false, reasons },
      }).success,
    ).toBe(false);
  });
});

describe("customer data time contract", () => {
  it("accepts a record whose data time is unknown", () => {
    const record = { ...customerRecordFixture(), dataAsOf: null };
    expect(customerRecordSchema.parse(record)).toEqual(record);
  });

  it.each([
    "2026-12-07T13:00:00Z",
    "2026-12-07T13:00:00.123Z",
    "2026-12-07T10:00:00-03:00",
  ])("accepts data time %s and can display it", (dataAsOf) => {
    const parsed = customerRecordSchema.parse({
      ...customerRecordFixture(),
      dataAsOf,
    });
    expect(parsed.dataAsOf).toBe(dataAsOf);
    expect(formatRecifeDateTime(parseAbsolute(dataAsOf))).toBe(
      "07/12 às 10h00",
    );
  });

  it.each([
    "2026-12-07",
    "2026-12-07T13:00:00",
    "2026-12-07T13:00Z",
    "2026-12-07T13:00:00.1234Z",
    "",
    0,
  ])("rejects data time %j", (dataAsOf) =>
    expect(
      customerRecordSchema.safeParse({ ...customerRecordFixture(), dataAsOf })
        .success,
    ).toBe(false),
  );
});

describe("customer refresh contract", () => {
  const refreshed = () => ({
    ...customerRecordFixture(),
    refreshedAt: "2026-12-07T13:05:00.000Z",
  });

  it("preserves the refreshed record and its refresh time", () => {
    expect(refreshedCustomerRecordSchema.parse(refreshed())).toEqual(
      refreshed(),
    );
  });

  it.each([undefined, null, "2026-12-07", "2026-12-07T13:05:00.1234Z"])(
    "rejects refresh time %j",
    (refreshedAt) =>
      expect(
        refreshedCustomerRecordSchema.safeParse({
          ...refreshed(),
          refreshedAt,
        }).success,
      ).toBe(false),
  );

  it("keeps the order eligibility consistency rule", () => {
    expect(
      refreshedCustomerRecordSchema.safeParse({
        ...refreshed(),
        newOrder: { allowed: true, reasons: [] },
      }).success,
    ).toBe(false);
  });

  it("rejects the former-seller shape without credit figures", () => {
    expect(
      refreshedCustomerRecordSchema.safeParse({
        ...refreshed(),
        creditLimitCents: null,
        openCents: null,
        overdueCents: null,
        availableCents: null,
        overdueReceivables: null,
        newOrder: null,
      }).success,
    ).toBe(false);
  });
});
