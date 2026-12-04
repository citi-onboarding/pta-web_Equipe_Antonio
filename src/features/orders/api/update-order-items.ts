import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderSchema } from "../types/order";

export type OrderItemInput = { productCode: string; quantity: number };

export function updateOrderItems(
  client: ApiClient,
  id: string,
  items: OrderItemInput[],
) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}/items`, {
    method: "PUT",
    body: { items },
    schema: orderSchema,
  });
}
