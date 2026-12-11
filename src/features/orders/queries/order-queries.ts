import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { OrderSource } from "../api/order-source";
import {
  customerSearchGroup,
  customerSearchGroupCount,
  mergeCustomersOrders,
  type CustomersOrders,
} from "../lib/customers-orders";
import type { OrderListFilters } from "../lib/order-list-filters";

export function orderQueryKey(source: OrderSource, id: string) {
  return ["orders", source.kind, id] as const;
}

export function orderQueryOptions(source: OrderSource, id: string) {
  return queryOptions({
    queryKey: orderQueryKey(source, id),
    queryFn: () => source.getOrder(id),
    staleTime: 0,
    retry: false,
  });
}

export function importLinesQueryKey(source: OrderSource, id: string) {
  return ["orders", source.kind, "import-lines", id] as const;
}

export function importLinesQueryOptions(
  source: OrderSource,
  id: string,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: importLinesQueryKey(source, id),
    queryFn: ({ signal }) => source.getImportLines(id, signal),
    enabled,
    retry: false,
    staleTime: 0,
  });
}

export function ordersListQueryOptions(
  source: OrderSource,
  filters: OrderListFilters,
) {
  return queryOptions({
    queryKey: ["orders", source.kind, "list", filters],
    queryFn: ({ signal }) => source.listOrders(filters, signal),
    staleTime: 0,
    retry: false,
  });
}

/**
 * How long the orders of the customers of a name search, once read, are shown
 * again without a new request (going back to a page, or to a name searched a
 * moment ago).
 */
const customersOrdersFreshTime = 60_000;

/**
 * The orders of the customers found by a name search, read one group of
 * customers at a time (`CUSTOMER_SEARCH_GROUP_SIZE`, one request each for
 * their first page of orders). Each page of the query is one group, counted
 * from 0, and the next one is read only when asked for (`fetchNextPage`), so a
 * search never walks through every page of the list nor asks for every
 * customer found at once.
 *
 * `openedAt` (when the orders page opened) is part of the key: orders read on
 * an earlier visit are not shown again, and the new visit starts from the
 * first group instead of reading again every group read before.
 */
export function customersOrdersQueryOptions(
  source: OrderSource,
  customerCodes: readonly string[],
  { status, seller }: Pick<OrderListFilters, "status" | "seller">,
  openedAt = 0,
) {
  const codes = [...customerCodes];
  const groupCount = customerSearchGroupCount(codes.length);
  return infiniteQueryOptions({
    queryKey: [
      "orders",
      source.kind,
      "list-by-customers",
      { codes, status, seller, openedAt },
    ],
    queryFn: async ({ pageParam, signal }): Promise<CustomersOrders> =>
      mergeCustomersOrders(
        await Promise.all(
          customerSearchGroup(codes, pageParam).map((customer) =>
            source.listOrders(
              {
                customer,
                ...(status ? { status } : {}),
                ...(seller ? { seller } : {}),
                page: 1,
              },
              signal,
            ),
          ),
        ),
      ),
    initialPageParam: 0,
    getNextPageParam: (_last, _all, group) =>
      group + 1 < groupCount ? group + 1 : undefined,
    enabled: codes.length > 0,
    staleTime: customersOrdersFreshTime,
    retry: false,
  });
}

export function productsQueryOptions(source: OrderSource, search: string) {
  const trimmed = search.trim();
  return queryOptions({
    queryKey: ["orders", source.kind, "products", trimmed],
    queryFn: () => source.searchProducts(trimmed),
    enabled: trimmed.length >= 2 && trimmed.length <= 100,
    retry: false,
  });
}
