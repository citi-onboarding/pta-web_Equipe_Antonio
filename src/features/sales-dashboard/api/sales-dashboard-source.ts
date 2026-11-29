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

export type SalesDashboardSource = {
  kind: SalesDashboardSourceKind;
  getWeeklyRevenue(weekStart?: CivilDate): Promise<WeeklyRevenue>;
  getOverdueCustomers(): Promise<OverdueCustomers>;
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
    getOverdueCustomers: () => getExampleOverdueCustomers(now()),
  };
}
