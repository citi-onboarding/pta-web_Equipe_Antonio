import type { ChurnRiskCustomer } from "../types/churn-risk";

export type RiskSort = "risk" | "value" | "days";

/** High risk comes before medium; anything else goes last. */
function bandRank(customer: ChurnRiskCustomer): number {
  return customer.band === "high" ? 0 : 1;
}

/** Oldest last purchase first; customers without a purchase go last. */
function byDays(a: ChurnRiskCustomer, b: ChurnRiskCustomer): number {
  if (a.lastPurchaseOn === b.lastPurchaseOn) return 0;
  if (a.lastPurchaseOn === null) return 1;
  if (b.lastPurchaseOn === null) return -1;
  return a.lastPurchaseOn.localeCompare(b.lastPurchaseOn);
}

/**
 * Sorted copy, the single order used by the table and the revenue strip.
 * "risk": high band first, then revenue descending within each band.
 * "value": revenue descending. "days": most days without buying first.
 */
export function sortRiskCustomers(
  customers: readonly ChurnRiskCustomer[],
  sort: RiskSort,
): ChurnRiskCustomer[] {
  const copy = [...customers];
  if (sort === "value")
    return copy.sort((a, b) => b.revenue12mCents - a.revenue12mCents);
  if (sort === "days")
    return copy.sort(
      (a, b) => byDays(a, b) || b.revenue12mCents - a.revenue12mCents,
    );
  return copy.sort(
    (a, b) =>
      bandRank(a) - bandRank(b) || b.revenue12mCents - a.revenue12mCents,
  );
}
