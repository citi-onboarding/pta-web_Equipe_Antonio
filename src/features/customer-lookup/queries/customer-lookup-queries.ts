import { queryOptions } from "@tanstack/react-query";

import { ApiContractError, ApiError } from "@/shared/lib/api/errors";

import type { CustomerLookupSource } from "../api/customer-lookup-source";

function retryCustomerRead(failureCount: number, error: Error) {
  if (error instanceof ApiContractError) return false;
  if (error instanceof ApiError && [400, 401, 403, 404].includes(error.status))
    return false;
  return failureCount < 1;
}

export function customerSearchQueryOptions(
  source: CustomerLookupSource,
  text: string,
) {
  const trimmed = text.trim();
  return queryOptions({
    queryKey: ["customer-lookup", source.kind, "search", trimmed],
    queryFn: ({ signal }) => source.searchCustomers(trimmed, signal),
    enabled: trimmed.length >= 2,
    retry: retryCustomerRead,
  });
}

export function customerRecordQueryOptions(
  source: CustomerLookupSource,
  code: string,
) {
  return queryOptions({
    queryKey: ["customer-lookup", source.kind, "record", code],
    queryFn: ({ signal }) => source.getCustomer(code, signal),
    retry: retryCustomerRead,
  });
}

export function customerRecentQueryOptions(source: CustomerLookupSource) {
  return queryOptions({
    queryKey: ["customer-lookup", source.kind, "recent"],
    queryFn: ({ signal }) => source.getRecentCustomers(signal),
    retry: retryCustomerRead,
  });
}
