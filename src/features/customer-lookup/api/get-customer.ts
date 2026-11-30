import type { ApiClient } from "@/shared/lib/api/create-client";

import { customerRecordSchema } from "../types/customer-lookup";
import type { CustomerRecord } from "../types/customer-lookup";

export function getCustomer(
  client: ApiClient,
  code: string,
  signal?: AbortSignal,
): Promise<CustomerRecord> {
  return client.request(`api/v1/customers/${encodeURIComponent(code)}`, {
    schema: customerRecordSchema,
    signal,
  });
}
