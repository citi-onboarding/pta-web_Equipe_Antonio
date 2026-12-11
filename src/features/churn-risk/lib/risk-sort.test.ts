import { describe, expect, it } from "vitest";

import type { ChurnRiskCustomer } from "../types/churn-risk";
import { sortRiskCustomers } from "./risk-sort";

const make = (
  code: string,
  band: "high" | "medium",
  revenue12mCents: number,
  lastPurchaseOn: string | null,
) =>
  ({
    customerCode: code,
    band,
    revenue12mCents,
    lastPurchaseOn,
  }) as unknown as ChurnRiskCustomer;

const rows = [
  make("A", "medium", 300, "2026-11-30"),
  make("B", "high", 100, "2026-09-01"),
  make("C", "high", 200, null),
  make("D", "medium", 500, "2026-10-01"),
];
const codes = (list: readonly ChurnRiskCustomer[]) =>
  list.map((c) => c.customerCode).join("");

describe("sortRiskCustomers", () => {
  it("orders by band then value by default", () => {
    expect(codes(sortRiskCustomers(rows, "risk"))).toBe("CBDA");
  });
  it("orders by revenue descending", () => {
    expect(codes(sortRiskCustomers(rows, "value"))).toBe("DACB");
  });
  it("orders by most days without buying, no purchase last", () => {
    expect(codes(sortRiskCustomers(rows, "days"))).toBe("BDAC");
  });
});
