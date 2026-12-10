import type { ApiClient } from "@/shared/lib/api/create-client";

import { churnRiskListSchema } from "../types/churn-risk";

/** The server applies portfolio authorization before returning the list. */
export function getChurnRisk(client: ApiClient) {
  return client.request("api/v1/churn-risk", { schema: churnRiskListSchema });
}
