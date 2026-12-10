import { Button } from "@/shared/ui/button";

import type { DocumentTriageSource } from "../api/document-triage-source";
import { proposalRequestFailure } from "../lib/contract-proposal-form";
import { useProposeContract } from "../queries/use-propose-contract";
import type { ContractProposal } from "../types/contract-proposal";

/** `Propor cadastro`: asks for a proposal; nothing is saved here (RN-10). */
export function ProposeContractAction({
  source,
  triageId,
  onProposed,
}: {
  source: DocumentTriageSource;
  triageId: string;
  onProposed: (proposal: ContractProposal) => void;
}) {
  const request = useProposeContract({ source, triageId, onProposed });

  return (
    <div className="grid gap-2">
      <Button
        className="w-fit"
        busy={request.isBusy}
        onClick={() => request.propose()}
      >
        Propor cadastro
      </Button>
      <p role="status" className="text-ink-muted text-sm">
        {request.isBusy ? "Lendo o contrato…" : ""}
      </p>
      {request.error && !request.isBusy ? (
        <p role="alert" className="text-bad text-sm font-semibold">
          {proposalRequestFailure(request.error)}
        </p>
      ) : null}
    </div>
  );
}
