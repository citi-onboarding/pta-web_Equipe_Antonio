import type { ApiClient } from "@/shared/lib/api/create-client";

import { contractListSchema } from "../types/contracts";

/** Every contract with its server-computed situation (MANAGER only). */
export function getContracts(client: ApiClient) {
  return client.request("api/v1/contracts", { schema: contractListSchema });
}
