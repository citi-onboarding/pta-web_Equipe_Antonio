import type { ApiClient } from "@/shared/lib/api/create-client";

import { monthlyRevenueSchema } from "../types/sales-dashboard";

export function getMonthlyRevenue(client: ApiClient) {
  return client.request("api/v1/sales-dashboard/monthly-revenue", {
    schema: monthlyRevenueSchema,
  });
}
