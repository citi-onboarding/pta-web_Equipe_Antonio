import type { ApiClient } from "@/shared/lib/api/create-client";

import { refreshedCustomerRecordSchema } from "../types/customer-lookup";
import type { RefreshedCustomerRecord } from "../types/customer-lookup";

export function refreshCustomer(
  client: ApiClient,
  code: string,
): Promise<RefreshedCustomerRecord> {
  return client.request(
    `api/v1/customers/${encodeURIComponent(code)}/refresh`,
    {
      method: "POST",
      schema: refreshedCustomerRecordSchema,
      // The server can take over 15 s (lease, ERP reads, writes): the default
      // 10 s would report a failure while it still works.
      timeoutMs: 45_000,
    },
  );
}
