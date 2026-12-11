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

export function productsQueryOptions(source: OrderSource, search: string) {
  const trimmed = search.trim();
  return queryOptions({
    queryKey: ["orders", source.kind, "products", trimmed],
    queryFn: () => source.searchProducts(trimmed),
    enabled: trimmed.length >= 2 && trimmed.length <= 100,
    retry: false,
  });
}
