import type { ApiClient } from "@/shared/lib/api/create-client";

import { customerSearchResultSchema } from "../types/customer-lookup";
import type { CustomerSearchResult } from "../types/customer-lookup";

export function searchCustomers(
  client: ApiClient,
  search: string,
  signal?: AbortSignal,
): Promise<CustomerSearchResult> {
  return client.request("api/v1/customers", {
    params: { search },
    schema: customerSearchResultSchema,
    signal,
  });
}
