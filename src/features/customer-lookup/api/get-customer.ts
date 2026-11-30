import type { ApiClient } from "@/shared/lib/api/create-client";

import type { CustomerRecord } from "../types/customer-lookup";

export function getCustomer(
  client: ApiClient,
  code: string,
  signal?: AbortSignal,
): Promise<CustomerRecord> {
  void client;
  void code;
  void signal;
  return Promise.reject(new Error("Customer record is not implemented."));
}
