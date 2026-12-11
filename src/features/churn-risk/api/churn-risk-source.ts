import type { ApiClient } from "@/shared/lib/api/create-client";

import type {
  ChurnContact,
  ChurnContactCleared,
  ChurnRiskList,
} from "../types/churn-risk";
import { createExampleChurnRiskSource } from "../lib/example-churn-risk";
import { getChurnRisk } from "./get-churn-risk";
import { markContact } from "./mark-contact";
import { unmarkContact } from "./unmark-contact";

export type ChurnRiskSource = {
  kind: "example" | "api";
  getList(): Promise<ChurnRiskList>;
  markContact(customerCode: string): Promise<ChurnContact>;
  /** Clears the contact shown for the customer, for every user. */
  unmarkContact(customerCode: string): Promise<ChurnContactCleared>;
};

export function createApiChurnRiskSource(client: ApiClient): ChurnRiskSource {
  return {
    kind: "api",
    getList: () => getChurnRisk(client),
    markContact: (code) => markContact(client, code),
    unmarkContact: (code) => unmarkContact(client, code),
  };
}

export { createExampleChurnRiskSource };
