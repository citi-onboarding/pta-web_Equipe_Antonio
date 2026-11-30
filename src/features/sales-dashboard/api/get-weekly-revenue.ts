import type { ApiClient } from "@/shared/lib/api/create-client";
import type { CivilDate } from "@/shared/lib/civil-date";

import { weeklyRevenueSchema } from "../types/sales-dashboard";

/** Weekly revenue for the week starting `weekStart`, or the last closed week. */
export function getWeeklyRevenue(client: ApiClient, weekStart?: CivilDate) {
  return client.request("api/v1/sales-dashboard/weekly-revenue", {
    schema: weeklyRevenueSchema,
    params: { weekStart },
  });
}
