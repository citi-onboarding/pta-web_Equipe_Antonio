import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
import type { ContractProposal } from "../types/contract-proposal";

/**
 * Asks the server to read the contract once. A repeated activation while the
 * request runs sends nothing, and a failure is never retried by itself: the
 * server may already hold the proposal.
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
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: (id: string) => source.proposeContract(id),
    retry: false,
    networkMode: "always",
  });

  function propose() {
    // The ref covers a second click before React renders the busy state.
    if (sending.current) return;
    sending.current = true;
    // Per-call callbacks do not run once the caller unmounted, so an answer
    // arriving after sign-out goes nowhere.
    mutation.mutate(triageId, {
      onSuccess: (proposal) => onProposed(proposal),
      onSettled: () => {
        sending.current = false;
      },
    });
  }

  return { propose, isBusy: mutation.isPending, error: mutation.error };
}
