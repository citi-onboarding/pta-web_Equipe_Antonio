import { queryOptions } from "@tanstack/react-query";

import type { CustomerLookupSource } from "../api/customer-lookup-source";

export function customerSearchQueryOptions(
  source: CustomerLookupSource,
  text: string,
) {
  return queryOptions({
    queryKey: ["customer-lookup"],
    queryFn: ({ signal }) => source.searchCustomers(text, signal),
  });
}

export function customerRecordQueryOptions(
  source: CustomerLookupSource,
  code: string,
) {
  return queryOptions({
    queryKey: ["customer-lookup"],
    queryFn: ({ signal }) => source.getCustomer(code, signal),
  });
}
