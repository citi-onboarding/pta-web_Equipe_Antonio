import type { ApiClient } from "@/shared/lib/api/create-client";

import type { OrderListFilters } from "../lib/order-list-filters";
import { orderListSchema } from "../types/order";

export function listOrders(
  client: ApiClient,
  { customer, status, seller, page }: OrderListFilters,
  signal?: AbortSignal,
) {
  return client.request("api/v1/orders", {
    params: { customer, status, seller, page },
    schema: orderListSchema,
    signal,
  });
}
