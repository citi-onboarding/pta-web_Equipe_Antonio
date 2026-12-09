import type { ApiClient } from "@/shared/lib/api/create-client";

import { customerRecentResultSchema } from "../types/customer-lookup";
import type { CustomerRecentResult } from "../types/customer-lookup";

export function getRecentCustomers(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<CustomerRecentResult> {
  return client.request("api/v1/customers/recent", {
    schema: customerRecentResultSchema,
    signal,
  });
}
