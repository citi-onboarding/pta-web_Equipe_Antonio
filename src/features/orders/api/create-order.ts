import type { ApiClient } from "@/shared/lib/api/create-client";
import { orderSchema } from "../types/order";

export function createOrder(client: ApiClient, customerCode: string) {
  return client.request("api/v1/orders", {
    method: "POST",
    body: { customerCode },
    schema: orderSchema,
  });
}
