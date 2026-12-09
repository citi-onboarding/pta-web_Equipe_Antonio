import {
  useIsMutating,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useRef } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
import type { ContractProposal } from "../types/contract-proposal";

/**
 * Asks the server to read the contract once per document, even across
 * leaving and reopening the triage. A repeated activation while the request
 * runs sends nothing, and a failure is never retried by itself: the server may
 * already hold the proposal.
 */
export function useProposeContract({
  source,
  triageId,
  onProposed,
}: {
  source: DocumentTriageSource;
  triageId: string;
  onProposed: (proposal: ContractProposal) => void;
}) {
  const queryClient = useQueryClient();
  const sending = useRef(false);
  const mutationKey = [
    "document-triage",
    source.kind,
    "propose-contract",
    triageId,
  ] as const;
  const mutation = useMutation({
    mutationKey,
    mutationFn: (id: string) => source.proposeContract(id),
    retry: false,
    networkMode: "always",
    gcTime: 0,
  });
  const mutating = useIsMutating({ mutationKey, exact: true }) > 0;

  function propose() {
    // The ref covers a second click before React renders the busy state;
    // isMutating covers leaving and reopening the triage while a request runs.
    if (sending.current) return;
    if (queryClient.isMutating({ mutationKey, exact: true }) > 0) return;
    sending.current = true;
    // Per-call callbacks do not run once the caller unmounted, so an answer
    // arriving after sign-out or after leaving the page goes nowhere.
    mutation.mutate(triageId, {
      onSuccess: (proposal) => onProposed(proposal),
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  return {
    propose,
    isBusy: mutation.isPending || mutating,
    error: mutation.error,
  };
}
