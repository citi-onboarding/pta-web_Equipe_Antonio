import type { ApiClient } from "@/shared/lib/api/create-client";

import { overdueCustomersSchema } from "../types/sales-dashboard";

/** Overdue customers the signed-in user may see (the API applies RN-08). */
export function getOverdueCustomers(client: ApiClient) {
  return client.request("api/v1/sales-dashboard/overdue-customers", {
    schema: overdueCustomersSchema,
  });
}
