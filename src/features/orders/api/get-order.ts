import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderDetailSchema } from "../types/order";

export function getOrder(client: ApiClient, id: string) {
  return client.request(`api/v1/orders/${encodeURIComponent(id)}`, {
    schema: orderDetailSchema,
  });
}
