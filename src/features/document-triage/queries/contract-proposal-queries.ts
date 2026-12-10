import { queryOptions } from "@tanstack/react-query";

import type { DocumentTriageSource } from "../api/document-triage-source";

export function contractProposalKey(
  kind: DocumentTriageSource["kind"],
  id: string,
) {
  return ["document-triage", kind, "contract-proposal", id] as const;
}

export function contractProposalQueryOptions(
  source: DocumentTriageSource,
  id: string,
) {
  return queryOptions({
    queryKey: contractProposalKey(source.kind, id),
    queryFn: ({ signal }) => source.getContractProposal(id, signal),
    retry: false,
  });
}
