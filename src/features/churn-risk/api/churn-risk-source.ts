import type { ApiClient } from "@/shared/lib/api/create-client";

import type { ChurnContact, ChurnRiskList } from "../types/churn-risk";
import { createExampleChurnRiskSource } from "../lib/example-churn-risk";
import { getChurnRisk } from "./get-churn-risk";
import { markContact } from "./mark-contact";

export type ChurnRiskSource = {
  kind: "example" | "api";
  getList(): Promise<ChurnRiskList>;
  markContact(customerCode: string): Promise<ChurnContact>;
};

export function createApiChurnRiskSource(client: ApiClient): ChurnRiskSource {
  return {
    kind: "api",
    getList: () => getChurnRisk(client),
    markContact: (code) => markContact(client, code),
  };
}

export { createExampleChurnRiskSource };
