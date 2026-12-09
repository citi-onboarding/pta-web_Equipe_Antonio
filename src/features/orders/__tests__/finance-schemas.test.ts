import { describe, expect, it } from "vitest";

import { orderSentSchema } from "../types/order-submission";
import {
  approvalNotEligibleSchema,
  authorizedByMaxLength,
  financeQueueSchema,
  justificationLimits,
  orderAwaitingFinanceSchema,
  orderRejectedSchema,
} from "../types/finance";

const row = {
  id: "7f0c3a52-2f1e-4d45-8d3b-6a4a9d7a1e10",
  customer: { code: "C0010", companyName: "Elétrica Suape" },
  seller: "Patrícia Lins",
  totalCents: 2_680_000,
  availableCents: 2_500_000,
  exceedsCents: 180_000,
  creditLimitCents: 10_000_000,
  exceedsBasisPoints: 180,
  withinApprovalCeiling: true,
  justification: "Cliente paga os títulos na sexta",
  forwardedAt: "2026-12-06T10:00:00.000Z",
};

describe("finance schemas", () => {
  it("fixes the text limits", () => {
    expect(justificationLimits).toEqual({ min: 10, max: 500 });
    expect(authorizedByMaxLength).toBe(120);
  });

  it("accepts a queue, including an empty one", () => {
    expect(financeQueueSchema.safeParse({ orders: [row] }).success).toBe(true);
    expect(financeQueueSchema.safeParse({ orders: [] }).success).toBe(true);
  });

  it("accepts a negative available limit and a timestamp with 7 digits", () => {
    const result = financeQueueSchema.safeParse({
      orders: [
        {
          ...row,
          availableCents: -120_000,
          forwardedAt: "2026-12-06T10:00:00.1234567Z",
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it.each([
    ["a missing field", { ...row, seller: undefined }],
    ["a total as a string", { ...row, totalCents: "2680000" }],
    ["a negative total", { ...row, totalCents: -1 }],
    ["a negative excess", { ...row, exceedsCents: -1 }],
    ["an id that is not a UUID", { ...row, id: "123" }],
    ["a date that is not a date", { ...row, forwardedAt: "yesterday" }],
    ["a fractional amount", { ...row, availableCents: 10.5 }],
  ])("rejects %s", (_name, bad) => {
    expect(financeQueueSchema.safeParse({ orders: [bad] }).success).toBe(false);
  });

  it("accepts only the status each answer promises", () => {
    expect(
      orderAwaitingFinanceSchema.safeParse({ status: "AWAITING_FINANCE" })
        .success,
    ).toBe(true);
    expect(
      orderAwaitingFinanceSchema.safeParse({ status: "SENT" }).success,
    ).toBe(false);
    expect(orderRejectedSchema.safeParse({ status: "REJECTED" }).success).toBe(
      true,
    );
    expect(orderRejectedSchema.safeParse({ status: "APPROVED" }).success).toBe(
      false,
    );
  });

  it("reads the reasons of a customer that cannot be approved", () => {
    expect(
      approvalNotEligibleSchema.safeParse({ reasons: ["CUSTOMER_TRANSFERRED"] })
        .success,
    ).toBe(true);
    expect(
      approvalNotEligibleSchema.safeParse({
        reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_INACTIVE"],
      }).success,
    ).toBe(true);
    expect(approvalNotEligibleSchema.safeParse({ reasons: [] }).success).toBe(
      false,
    );
    expect(
      approvalNotEligibleSchema.safeParse({ reasons: ["CREDIT_LIMIT"] })
        .success,
    ).toBe(false);
  });

  it("keeps the approve success as the send success", () => {
    expect(
      orderSentSchema.safeParse({
        status: "SENT",
        erpOrderNumber: 70003,
        valuesChanged: false,
      }).success,
    ).toBe(true);
  });
});

describe("S3-12 ceiling fields in the queue schema", () => {
  it.each([
    "creditLimitCents",
    "exceedsBasisPoints",
    "withinApprovalCeiling",
  ] as const)("requires %s", (key) => {
    expect(
      financeQueueSchema.safeParse({ orders: [{ ...row, [key]: undefined }] })
        .success,
    ).toBe(false);
  });

  it("preserves a signed limit and nullable percentage", () => {
    const order = {
      ...row,
      creditLimitCents: -100,
      exceedsBasisPoints: null,
      withinApprovalCeiling: false,
    };
    expect(financeQueueSchema.parse({ orders: [order] }).orders[0]).toEqual(
      order,
    );
  });

  it.each([-1, 5.5, "1500"])(
    "rejects malformed percentage %s",
    (exceedsBasisPoints) => {
      expect(
        financeQueueSchema.safeParse({
          orders: [{ ...row, exceedsBasisPoints }],
        }).success,
      ).toBe(false);
    },
  );
});
