import { z } from "zod";

import type { ApiClient } from "@/shared/lib/api/create-client";

/** Marks the proposal discarded; the API answers 204 and saves no contract. */
export async function discardContractProposal(
  client: ApiClient,
  id: string,
): Promise<void> {
  await client.request(
    `api/v1/contract-proposals/${encodeURIComponent(id)}/discard`,
    { method: "POST", schema: z.undefined() },
  );
}
