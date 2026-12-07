import type { ApiClient } from "@/shared/lib/api/create-client";

import { monthDetailSchema } from "../types/sales-dashboard";

export function getMonthDetail(client: ApiClient, month: string) {
  return client.request(`api/v1/sales-dashboard/monthly-revenue/${month}`, {
    schema: monthDetailSchema.refine((detail) => detail.month === month, {
      path: ["month"],
      message: "The response month must match the requested month.",
    }),
  });
}
