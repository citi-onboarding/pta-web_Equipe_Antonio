import type { ApiClient } from "@/shared/lib/api/create-client";

import { contractProposalResponseSchema } from "../types/contract-proposal";

export async function getContractProposal(
  client: ApiClient,
  id: string,
  signal?: AbortSignal,
) {
  const answer = await client.request(
    `api/v1/contract-proposals/${encodeURIComponent(id)}`,
    { signal, schema: contractProposalResponseSchema },
  );
  return answer.proposal;
}
