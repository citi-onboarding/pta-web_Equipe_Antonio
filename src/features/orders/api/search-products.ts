import type { ApiClient } from "@/shared/lib/api/create-client";
import { productSearchSchema } from "../types/order";

export function searchProducts(client: ApiClient, search: string) {
  return client.request("api/v1/products", {
    params: { search: search.trim() },
    schema: productSearchSchema,
  });
}
