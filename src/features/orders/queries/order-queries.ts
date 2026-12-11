import { queryOptions } from "@tanstack/react-query";

import type { OrderSource } from "../api/order-source";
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

export function importLinesQueryOptions(
  source: OrderSource,
  id: string,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: ["orders", source.kind, "import-lines", id],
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

export function productsQueryOptions(source: OrderSource, search: string) {
  const trimmed = search.trim();
  return queryOptions({
    queryKey: ["orders", source.kind, "products", trimmed],
    queryFn: () => source.searchProducts(trimmed),
    enabled: trimmed.length >= 2 && trimmed.length <= 100,
    retry: false,
  });
}

export const allOrdersPageLimit = 100;
const allOrdersBatch = 4;

// The back has no search by customer name, so a name search walks every page
// of the list for the status and seller filters and filters the rows here.
export function allOrdersQueryOptions(
  source: OrderSource,
  filters: Omit<OrderListFilters, "page">,
  enabled: boolean,
) {
  return queryOptions({
    queryKey: ["orders", source.kind, "all", filters],
    enabled,
    queryFn: async ({ signal }) => {
      const firstPage = await source.listOrders(
        { ...filters, page: 1 },
        signal,
      );
      const orders = [...firstPage.orders];
      const lastPage = Math.min(firstPage.totalPages, allOrdersPageLimit);
      for (let start = 2; start <= lastPage; start += allOrdersBatch) {
        const numbers = Array.from(
          { length: Math.min(allOrdersBatch, lastPage - start + 1) },
          (_, index) => start + index,
        );
        const pages = await Promise.all(
          numbers.map((page) =>
            source.listOrders({ ...filters, page }, signal),
          ),
        );
        for (const page of pages) orders.push(...page.orders);
      }
      return {
        orders,
        pageSize: firstPage.orders.length,
        capped: firstPage.totalPages > allOrdersPageLimit,
      };
    },
    staleTime: 0,
    retry: false,
  });
}
