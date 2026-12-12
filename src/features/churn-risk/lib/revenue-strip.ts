import type { ChurnRiskCustomer } from "../types/churn-risk";

/** How many customer blocks fit comfortably before the "+N outros" block. */
export function maxStripBlocks(widthPx: number): number {
  if (!Number.isFinite(widthPx) || widthPx <= 0) return 8;
  if (widthPx < 520) return 4;
  if (widthPx < 760) return 5;
  if (widthPx < 960) return 6;
  return 8;
}

/** Splits customers with revenue into the first ones in the given order (shown) and the rest. It never reorders: pass the same sorted list the table uses. */
export function splitStripCustomers(
  customers: readonly ChurnRiskCustomer[],
  max: number,
): {
  shown: ChurnRiskCustomer[];
  rest: ChurnRiskCustomer[];
  restCents: number;
} {
  const ranked = customers.filter((customer) => customer.revenue12mCents > 0);
  const shown = ranked.slice(0, max);
  const rest = ranked.slice(max);
  return {
    shown,
    rest,
    restCents: rest.reduce((sum, c) => sum + c.revenue12mCents, 0),
  };
}

/** Short money label for narrow blocks, such as "R$ 213 mil" or "R$ 1,2 mi". */
export function formatCompactCents(cents: number): string {
  const reais = Math.max(0, cents) / 100;
  if (reais >= 1_000_000)
    return `R$ ${(reais / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (reais >= 1000) return `R$ ${Math.round(reais / 1000)} mil`;
  return `R$ ${Math.round(reais)}`;
}
