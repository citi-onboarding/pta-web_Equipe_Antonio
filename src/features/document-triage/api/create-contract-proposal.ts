import type { ApiClient } from "@/shared/lib/api/create-client";

import { contractProposalResponseSchema } from "../types/contract-proposal";

/** The model reads the contract, which may take a minute (as the upload). */
const PROPOSAL_TIMEOUT_MS = 90_000;

/**
 * Asks the API to read a classified contract into a pending proposal. Only the
 * triage id is sent; a pending proposal comes back without another reading.
 */
export async function createContractProposal(
  client: ApiClient,
  triageId: string,
) {
  const answer = await client.request(
    `api/v1/document-triage/${encodeURIComponent(triageId)}/contract-proposal`,
    {
      method: "POST",
      timeoutMs: PROPOSAL_TIMEOUT_MS,
      schema: contractProposalResponseSchema,
    },
  );
  return answer.proposal;
}
