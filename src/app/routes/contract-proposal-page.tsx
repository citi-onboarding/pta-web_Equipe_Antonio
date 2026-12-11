import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { z } from "zod";

import type { DocumentTriageSource } from "@/features/document-triage/api/document-triage-source";
import { ContractProposalForm } from "@/features/document-triage/components/contract-proposal-form";
import { proposalReadRefusal } from "@/features/document-triage/lib/contract-proposal-form";
import { triageEyebrow } from "@/features/document-triage/lib/triage-labels";
import { contractProposalQueryOptions } from "@/features/document-triage/queries/contract-proposal-queries";
import { useContractProposalDecision } from "@/features/document-triage/queries/use-contract-proposal-decision";
import type { ContractProposal } from "@/features/document-triage/types/contract-proposal";
import { BackLink } from "@/shared/ui/back-link";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";

import { useDocumentTriageSource } from "../document-triage-source";

/** Asks before discarding; focus moves to the decision so it is announced. */
function DiscardQuestion({
  busy,
  onConfirm,
  onCancel,
}: {
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const questionId = useId();
  const confirmButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmButton.current?.focus();
  }, []);

  return (
    <div
      role="group"
      aria-labelledby={questionId}
      className="border-line-forte bg-surface-raised grid gap-3 rounded-lg border p-4"
    >
      <p id={questionId}>
        Descartar a proposta? Não será possível propor de novo a partir deste
        PDF.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          ref={confirmButton}
          variant="secondary"
          disabled={busy}
          onClick={onConfirm}
        >
          Confirmar descarte
        </Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

function PendingProposal({
  proposal,
  source,
  onDecided,
  triageId,
}: {
  proposal: ContractProposal;
  source: DocumentTriageSource;
  onDecided: () => void;
  triageId: string;
}) {
  const navigate = useNavigate();
  const discardButton = useRef<HTMLButtonElement>(null);
  const decision = useContractProposalDecision({
    source,
    proposal,
    onDecided,
    onConfirmed: () => void navigate("/contratos"),
    onDiscarded: () =>
      void navigate(`/triagem/${encodeURIComponent(triageId)}`, {
        state: { contractProposalDiscarded: true },
      }),
  });
  return (
    <div className="grid gap-4">
      {proposal.maliciousInstruction && (
        <p
          role="note"
          className="bg-warn-bg text-warn rounded-md px-3 py-2 font-semibold"
        >
          Este PDF tinha instruções para o sistema. Elas foram ignoradas:
          confira cada campo antes de confirmar.
        </p>
      )}
      {decision.alert && (
        <p role="alert" className="text-bad">
          {decision.alert}
        </p>
      )}
      <ContractProposalForm
        proposal={proposal}
        values={decision.values}
        errors={decision.errors}
        onChange={decision.change}
        onSubmit={() => void decision.submit()}
        onDiscard={() => decision.setDiscardOpen(true)}
        discardRef={discardButton}
        busy={decision.busy}
      />
      {decision.discardOpen && (
        <DiscardQuestion
          busy={decision.busy}
          onConfirm={() => void decision.confirmDiscard()}
          onCancel={() => {
            decision.setDiscardOpen(false);
            discardButton.current?.focus();
          }}
        />
      )}
    </div>
  );
}

export function ContractProposalPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  const proposalId = search.get("proposta") ?? "";
  const validId = z.uuid().safeParse(proposalId).success;
  const source = useDocumentTriageSource();
  const query = useQuery({
    ...contractProposalQueryOptions(source, proposalId),
    enabled: validId,
  });
  const proposal = query.data;
  const refusal = query.error ? proposalReadRefusal(query.error) : undefined;
  const absent =
    !validId ||
    refusal === "Proposta não encontrada." ||
    (proposal && proposal.triageDocumentId !== id);

  return (
    <div className="grid min-w-0 gap-6">
      <BackLink to={`/triagem/${encodeURIComponent(id)}`}>
        Resultado da triagem
      </BackLink>
      <PageHeading eyebrow={triageEyebrow} title="Conferir contrato proposto" />
      <p
        role="note"
        className="border-line bg-surface-alt rounded-md border px-3 py-2 font-semibold"
      >
        Os campos foram lidos pela IA. Nada é salvo até você confirmar.
      </p>
      {absent ? (
        <p role="alert">Proposta não encontrada.</p>
      ) : refusal ? (
        <p role="alert">{refusal}</p>
      ) : query.isError ? (
        <div>
          <p role="alert">Não foi possível carregar os dados.</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : !proposal ? (
        <p role="status">Carregando…</p>
      ) : proposal.status === "confirmed" ? (
        <div>
          <p>Esta proposta já foi confirmada.</p>
          <Link to="/contratos" className="text-azul underline">
            Ver contratos
          </Link>
        </div>
      ) : proposal.status === "discarded" ? (
        <p>Esta proposta foi descartada.</p>
      ) : (
        <PendingProposal
          key={proposal.id}
          proposal={proposal}
          source={source}
          triageId={id}
          onDecided={() => {
            void query.refetch();
          }}
        />
      )}
    </div>
  );
}
