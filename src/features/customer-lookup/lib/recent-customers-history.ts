import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

import type {
  CustomerListItem,
  CustomerRecord,
} from "../types/customer-lookup";

/** How many customers the "Recentes" list shows. */
export const RECENT_CUSTOMERS_LIMIT = 6;

/**
 * The customers this user opened, the latest first. They stay only in memory
 * (the query cache): customer data never goes to browser storage, and signing
 * in, signing out or a rejected session clears the cache, so another user
 * never sees them. A reload starts over from the server's recent customers.
 */
export function recentHistoryQueryKey(userId: string) {
  return ["customer-lookup", "opened-history", userId] as const;
}

/** The list card of an opened record, with the badge the list would show. */
export function recentItemFromRecord(record: CustomerRecord): CustomerListItem {
  return {
    code: record.code,
    companyName: record.companyName,
    cnpj: record.cnpj,
    city: record.city,
    state: record.state,
    seller: record.seller,
    status: record.status,
    hasOverdue: (record.overdueReceivables?.length ?? 0) > 0,
  };
}

/**
 * Puts the customer first. A customer already in the list moves up instead
 * of repeating, and the oldest leaves once the list is full.
 */
export function addToRecentHistory(
  items: readonly CustomerListItem[],
  customer: CustomerListItem,
): CustomerListItem[] {
  return [
    customer,
    ...items.filter((item) => item.code !== customer.code),
  ].slice(0, RECENT_CUSTOMERS_LIMIT);
}

/**
 * The list shown under "Recentes": the opened customers first, then the
 * server's recent customers that are not there yet, up to the limit.
 */
export function mergeRecentCustomers(
  history: readonly CustomerListItem[],
  server: readonly CustomerListItem[],
): CustomerListItem[] {
  const seen = new Set(history.map((item) => item.code));
  return [...history, ...server.filter((item) => !seen.has(item.code))].slice(
    0,
    RECENT_CUSTOMERS_LIMIT,
  );
}

function keepWhileSignedIn(queryClient: QueryClient, userId: string) {
  // Nothing fetches the history, so it must not expire while unobserved.
  queryClient.setQueryDefaults(recentHistoryQueryKey(userId), {
    gcTime: Infinity,
    staleTime: Infinity,
  });
}

export function recordRecentCustomer(
  queryClient: QueryClient,
  userId: string,
  record: CustomerRecord,
) {
  keepWhileSignedIn(queryClient, userId);
  const item = recentItemFromRecord(record);
  queryClient.setQueryData<CustomerListItem[]>(
    recentHistoryQueryKey(userId),
    (current = []) =>
      current[0] && JSON.stringify(current[0]) === JSON.stringify(item)
        ? current
        : addToRecentHistory(current, item),
  );
}

export function useRecentHistory(userId: string): CustomerListItem[] {
  const queryClient = useQueryClient();
  keepWhileSignedIn(queryClient, userId);
  const key = recentHistoryQueryKey(userId);
  const query = useQuery({
    queryKey: key,
    queryFn: () => queryClient.getQueryData<CustomerListItem[]>(key) ?? [],
    initialData: () => queryClient.getQueryData<CustomerListItem[]>(key) ?? [],
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return query.data;
}
