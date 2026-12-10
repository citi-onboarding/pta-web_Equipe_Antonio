import type { ApiClient } from "@/shared/lib/api/create-client";

import { contractProposalResponseSchema } from "../types/contract-proposal";

/**
 * The API gives the model up to 120 s to read the contract; the extra time
 * covers reading the PDF and storing the proposal, so the browser receives the
 * API's own answer (the proposal or a 503) instead of giving up first.
 */
const PROPOSAL_TIMEOUT_MS = 130_000;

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
