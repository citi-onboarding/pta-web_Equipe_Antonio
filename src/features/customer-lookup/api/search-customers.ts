import type { ApiClient } from "@/shared/lib/api/create-client";

import type { CustomerSearchResult } from "../types/customer-lookup";

export function searchCustomers(
  client: ApiClient,
  search: string,
  signal?: AbortSignal,
): Promise<CustomerSearchResult> {
  void client;
  void search;
  void signal;
  return Promise.reject(new Error("Customer search is not implemented."));
}
