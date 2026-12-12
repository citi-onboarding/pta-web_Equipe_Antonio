import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import type { DocumentTriageSource } from "../api/document-triage-source";
import {
  checkProposalForm,
  confirmRefusal,
  discardRefusal,
  initialProposalValues,
  proposalFieldOrder,
} from "../lib/contract-proposal-form";
import { contractProposalKey } from "./contract-proposal-queries";
import type {
  ProposalFieldErrors,
  ProposalFormValues,
} from "../lib/contract-proposal-form";
import type { ContractProposal } from "../types/contract-proposal";

/** Keeps a manager's edits and decision requests within this proposal page. */
export function useContractProposalDecision({
  source,
  proposal,
  onConfirmed,
  onDiscarded,
  onDecided,
}: {
  source: DocumentTriageSource;
  proposal: ContractProposal;
  onConfirmed: () => void;
  onDiscarded: () => void;
  onDecided: () => void;
}) {
  const [values, setValues] = useState(() => initialProposalValues(proposal));
  const [errors, setErrors] = useState<ProposalFieldErrors>({});
  const [alert, setAlert] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);
  const queryClient = useQueryClient();
  const pending = useRef(false);
  const alive = useRef(true);
  // Strict mode runs the cleanup and the setup again on the same mount: only
  // setting the flag in the setup keeps a mounted page alive.
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const confirm = useMutation({
    mutationFn: (body: Parameters<typeof source.confirmContractProposal>[1]) =>
      source.confirmContractProposal(proposal.id, body),
    retry: false,
    networkMode: "always",
  });
  const discard = useMutation({
    mutationFn: () => source.discardContractProposal(proposal.id),
    retry: false,
    networkMode: "always",
  });

  // The page keeps the proposal fresh for a minute: record the decision so
  // going back shows it instead of the pending form. Only a cached proposal is
  // updated: after sign-out cleared the cache, nothing is written back.
  function recordDecision(status: "confirmed" | "discarded") {
    queryClient.setQueryData<ContractProposal>(
      contractProposalKey(source.kind, proposal.id),
      (cached) => cached && { ...cached, status },
    );
  }

  function focusFirst(fields: ProposalFieldErrors) {
    const field = proposalFieldOrder.find((candidate) => fields[candidate]);
    if (field)
      document.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
  }

  function change(field: keyof ProposalFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit() {
    if (pending.current) return;
    const checked = checkProposalForm(values, proposal);
    if ("errors" in checked) {
      setErrors(checked.errors);
      focusFirst(checked.errors);
      return;
    }
    pending.current = true;
    setAlert("");
    try {
      await confirm.mutateAsync(checked.body);
      recordDecision("confirmed");
      // The contract exists whether or not the page is still open, so the
      // cached lists go stale either way. Not awaited: while it runs, the
      // recorded status replaces the form, which would end this page before
      // it opens the list.
      void queryClient.invalidateQueries({ queryKey: ["contracts"] });
      if (!alive.current) return;
      onConfirmed();
    } catch (error) {
      if (!alive.current) return;
      const refusal = confirmRefusal(error);
      if (refusal.kind === "field") {
        const fieldErrors = { [refusal.field]: refusal.message };
        setErrors(fieldErrors);
        focusFirst(fieldErrors);
      } else if (refusal.kind === "decided") onDecided();
      else setAlert(refusal.message);
    } finally {
      pending.current = false;
    }
  }

  async function confirmDiscard() {
    if (pending.current) return;
    pending.current = true;
    setAlert("");
    try {
      await discard.mutateAsync();
      recordDecision("discarded");
      if (alive.current) onDiscarded();
    } catch (error) {
      if (!alive.current) return;
      const refusal = discardRefusal(error);
      if (refusal.kind === "decided") onDecided();
      else setAlert(refusal.message);
    } finally {
      pending.current = false;
    }
  }

  return {
    values,
    errors,
    alert,
    discardOpen,
    busy: confirm.isPending || discard.isPending,
    change,
    submit,
    confirmDiscard,
    setDiscardOpen,
  };
}
