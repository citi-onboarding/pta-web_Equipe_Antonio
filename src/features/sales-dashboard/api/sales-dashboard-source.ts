import type { ApiClient } from "@/shared/lib/api/create-client";
import type { CivilDate } from "@/shared/lib/civil-date";

import type { OverdueCustomers, WeeklyRevenue } from "../types/sales-dashboard";
import {
  getExampleOverdueCustomers,
  getExampleWeeklyRevenue,
} from "../lib/example-sales-dashboard";
import { getOverdueCustomers } from "./get-overdue-customers";
import { getWeeklyRevenue } from "./get-weekly-revenue";

/** Where the dashboard figures come from (VITE_SALES_DASHBOARD_SOURCE). */
export type SalesDashboardSourceKind = "example" | "api";

/**
 * Which overdue list a page shows: every portfolio (`/painel`) or the signed-in
 * seller's own (`/clientes-em-atraso`). With the API the server applies RN-08
 * from the session and both read the same route; the sample source returns one
 * fictitious seller's portfolio for `own`.
 */
export type OverduePortfolio = "all" | "own";

export type SalesDashboardSource = {
  kind: SalesDashboardSourceKind;
  getWeeklyRevenue(weekStart?: CivilDate): Promise<WeeklyRevenue>;
  getOverdueCustomers(portfolio: OverduePortfolio): Promise<OverdueCustomers>;
};

/** Real figures from the portal API, sent with the client's session token. */
export function createApiSalesDashboardSource(
  client: ApiClient,
): SalesDashboardSource {
  return {
    kind: "api",
    getWeeklyRevenue: (weekStart) => getWeeklyRevenue(client, weekStart),
    getOverdueCustomers: () => getOverdueCustomers(client),
  };
}

/** Invented figures, shown with the sample-data notice. */
export function createExampleSalesDashboardSource(
  now: () => number = Date.now,
): SalesDashboardSource {
  return {
    kind: "example",
    getWeeklyRevenue: (weekStart) => getExampleWeeklyRevenue(weekStart, now()),
    getOverdueCustomers: (portfolio) =>
      getExampleOverdueCustomers(now(), portfolio),
  };
}
