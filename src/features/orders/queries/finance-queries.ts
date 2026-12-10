import { queryOptions } from "@tanstack/react-query";

import type { OrderSource } from "../api/order-source";

export function financeQueueQueryKey(source: OrderSource) {
  return ["orders", source.kind, "finance-queue"] as const;
}

export function financeQueueQueryOptions(source: OrderSource) {
  return queryOptions({
    queryKey: financeQueueQueryKey(source),
    queryFn: ({ signal }) => source.financeQueue(signal),
    staleTime: 0,
    retry: false,
  });
}
