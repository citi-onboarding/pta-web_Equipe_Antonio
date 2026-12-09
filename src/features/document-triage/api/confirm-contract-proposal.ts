import type { ApiClient } from "@/shared/lib/api/create-client";

import { confirmedContractResponseSchema } from "../types/contract-proposal";
import type { ConfirmContractBody } from "../types/contract-proposal";

/** The only call that saves a contract: it sends the manager's final fields. */
export async function confirmContractProposal(
  client: ApiClient,
  id: string,
  body: ConfirmContractBody,
) {
  const answer = await client.request(
    `api/v1/contract-proposals/${encodeURIComponent(id)}/confirm`,
    { method: "POST", body, schema: confirmedContractResponseSchema },
  );
  return answer.contract;
}
