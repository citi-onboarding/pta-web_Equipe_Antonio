import { describe, expect, it } from "vitest";

import { churnContactSchema, churnRiskListSchema } from "./churn-risk";

const baseList = {
  asOf: "2026-12-08",
  source: "days_rule" as const,
  scoredOn: "2026-12-08",
  counts: { high: 1, medium: 0 },
  customers: [
    {
      customerCode: "EX-C-9001",
      companyName: "Obras Pitanga Ltda",
      seller: "Marina Teixeira",
      segment: "Construção",
      band: "high" as const,
      mainReason: "Sem comprar há 75 dias",
      lastPurchaseOn: "2026-09-24",
      revenue12mCents: 24500000,
      contactedAt: null,
    },
  ],
};

describe("churnRiskListSchema", () => {
  it("accepts signed negative revenue12mCents and empty seller strings", () => {
    const parsed = churnRiskListSchema.parse({
      ...baseList,
      customers: [
        {
          ...baseList.customers[0],
          seller: "",
          revenue12mCents: -15000,
        },
      ],
    });

    expect(parsed.customers[0].seller).toBe("");
    expect(parsed.customers[0].revenue12mCents).toBe(-15000);
  });

  it("rejects low-risk bands and non-integer revenue cents", () => {
    expect(() =>
      churnRiskListSchema.parse({
        ...baseList,
        customers: [{ ...baseList.customers[0], band: "low" }],
      }),
    ).toThrow();
    expect(() =>
      churnRiskListSchema.parse({
        ...baseList,
        customers: [{ ...baseList.customers[0], revenue12mCents: 12.5 }],
      }),
    ).toThrow();
  });

  it("trims sub-millisecond contact timestamps on list and contact responses", () => {
    const contact = churnContactSchema.parse({
      customerCode: "EX-C-9001",
      contactedAt: "2026-12-08T15:00:00.123456Z",
    });
    expect(contact.contactedAt).toBe("2026-12-08T15:00:00.123Z");
  });
});
