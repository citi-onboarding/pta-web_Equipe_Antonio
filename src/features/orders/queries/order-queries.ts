import { queryOptions } from "@tanstack/react-query";

import type { OrderSource } from "../api/order-source";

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

export function productsQueryOptions(source: OrderSource, search: string) {
  const trimmed = search.trim();
  return queryOptions({
    queryKey: ["orders", source.kind, "products", trimmed],
    queryFn: () => source.searchProducts(trimmed),
    enabled: trimmed.length >= 2 && trimmed.length <= 100,
    retry: false,
  });
}
