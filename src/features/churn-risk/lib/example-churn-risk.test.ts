import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { daysBetween } from "@/shared/lib/civil-date";

import { createExampleChurnRiskSource } from "./example-churn-risk";

describe("createExampleChurnRiskSource", () => {
  it.each([
    ["2026-12-08", Date.parse("2026-12-08T15:00:00Z")],
    ["2027-02-15", Date.parse("2027-02-15T15:00:00Z")],
  ])(
    "derives relative lastPurchaseOn dates matching mainReason and days_rule windows on %s",
    async (expectedDay, fixedNow) => {
      const cache = new QueryClient();
      const source = createExampleChurnRiskSource(
        "MANAGER",
        "manager-1",
        () => fixedNow,
        cache,
      );
      const list = await source.getList();

      expect(list.asOf).toBe(expectedDay);
      expect(list.scoredOn).toBe(expectedDay);
      expect(list.source).toBe("days_rule");
      expect(list.customers.length).toBeGreaterThan(0);

      for (const customer of list.customers) {
        expect(customer.lastPurchaseOn).not.toBeNull();
        const elapsed = daysBetween(customer.lastPurchaseOn!, list.asOf);
        const match = customer.mainReason.match(/(\d+)\s+dias/);
        expect(match).not.toBeNull();
        expect(elapsed).toBe(Number(match![1]));
        if (customer.band === "high") {
          expect(elapsed).toBeGreaterThanOrEqual(60);
          expect(elapsed).toBeLessThanOrEqual(89);
        } else {
          expect(elapsed).toBeGreaterThanOrEqual(30);
          expect(elapsed).toBeLessThanOrEqual(59);
        }
      }
    },
  );

  it.each([true, false])(
    "W4 unmarks an example contact (shared cache: %s)",
    async (shared) => {
      const fixedNow = Date.parse("2026-12-08T15:00:00Z");
      const source = createExampleChurnRiskSource(
        "SELLER",
        "seller-1",
        () => fixedNow,
        shared ? new QueryClient() : undefined,
      );
      const code = (await source.getList()).customers[0].customerCode;
      await source.markContact(code);

      await expect(source.unmarkContact(code)).resolves.toEqual({
        customerCode: code,
        contactedAt: null,
      });

      const after = await source.getList();
      expect(
        after.customers.find((c) => c.customerCode === code)?.contactedAt,
      ).toBeNull();
      await expect(source.unmarkContact("NOPE")).rejects.toThrow(
        "Unknown example customer.",
      );
    },
  );

  it("persists example contact marks in the shared QueryClient cache across instances and clears them on cache clear", async () => {
    const cache = new QueryClient();
    const fixedNow = Date.parse("2026-12-08T15:00:00Z");
    const first = createExampleChurnRiskSource(
      "SELLER",
      "seller-1",
      () => fixedNow,
      cache,
    );
    const initial = await first.getList();
    const targetCode = initial.customers[0].customerCode;

    const mark = await first.markContact(targetCode);
    expect(mark.customerCode).toBe(targetCode);

    const remounted = createExampleChurnRiskSource(
      "SELLER",
      "seller-1",
      () => fixedNow,
      cache,
    );
    const afterRemount = await remounted.getList();
    expect(
      afterRemount.customers.find((c) => c.customerCode === targetCode)
        ?.contactedAt,
    ).toBe(mark.contactedAt);

    // Another user does not inherit the first user's example contact marks.
    const otherUser = createExampleChurnRiskSource(
      "SELLER",
      "seller-2",
      () => fixedNow,
      cache,
    );
    const otherList = await otherUser.getList();
    expect(
      otherList.customers.find((c) => c.customerCode === targetCode)
        ?.contactedAt,
    ).toBeNull();

    // Clearing the QueryClient (on sign-out) drops all example marks.
    cache.clear();
    const afterSignOut = await remounted.getList();
    expect(
      afterSignOut.customers.find((c) => c.customerCode === targetCode)
        ?.contactedAt,
    ).toBeNull();
  });
});
