import type { ApiClient } from "@/shared/lib/api/create-client";
import { sendOrder } from "./send-order";

export function retryOrder(client: ApiClient, id: string) {
  return sendOrder(client, id, "retry");
}
