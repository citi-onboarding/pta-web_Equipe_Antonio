import { useLocation, useNavigate, useParams } from "react-router-dom";

import type { ContractsSource } from "@/features/contracts/api/contracts-source";
import type { DocumentTriageSource } from "@/features/document-triage/api/document-triage-source";
import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { ForwardPanel } from "@/features/document-triage/components/forward-panel";
import { ProposeContractAction } from "@/features/document-triage/components/propose-contract-action";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { TriageResult } from "@/features/document-triage/components/triage-result";
import {
  TriageErrorState,
  TriageLoadingState,
  TriageRefusalState,
} from "@/features/document-triage/components/triage-states";
import { isAiSpendLimit } from "@/features/document-triage/lib/ai-spend-limit";
import { triageReadRefusal } from "@/features/document-triage/lib/read-refusal";
import { triageEyebrow } from "@/features/document-triage/lib/triage-labels";
import { useCreateOrderDraft } from "@/features/document-triage/queries/use-create-order-draft";
import { useForwardDocument } from "@/features/document-triage/queries/use-forward-document";
import { useForwardState } from "@/features/document-triage/queries/use-forward-state";
import { useTriage } from "@/features/document-triage/queries/use-triage";
import type { DocumentTriageResult } from "@/features/document-triage/types/document-triage";
import { orderProblem } from "@/features/orders/lib/order-problems";
import { ApiError } from "@/shared/lib/api/errors";
import { BackLink } from "@/shared/ui/back-link";
import { Button } from "@/shared/ui/button";
import { Eyebrow } from "@/shared/ui/page-heading";

import { useContractsSource } from "../contracts-source";
import { useDocumentTriageSource } from "../document-triage-source";
import { navigation } from "../navigation";
import type { PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

/** Refusals the server reports with certainty; no draft is left to look for. */
const definiteRefusals: Record<string, string> = {
  "order-import-in-progress":
    "A leitura deste PDF já está em andamento. Tente de novo em instantes.",
  "customer-not-eligible":
    "Este cliente não pode receber um novo pedido agora.",
  "order-not-draft":
    "O pedido criado deste PDF não está mais em montagem. Confira seus pedidos.",
  "document-not-order": "Este documento não é um pedido.",
  "document-customer-required":
    "Não foi possível usar o cliente deste documento para criar o rascunho.",
  "document-customer-fixed":
    "Não foi possível usar o cliente deste documento para criar o rascunho.",
  "order-lines-not-found": "Nenhum item de pedido foi encontrado neste PDF.",
  "product-not-available":
    "O catálogo mudou durante a leitura. Tente criar o rascunho novamente.",
};

function draftFailure(error: Error) {
  const problemType = orderProblem(error)?.type ?? "";
  if (
    error instanceof ApiError &&
    error.status === 503 &&
    problemType === "order-extraction-failed"
  )
    return "Não foi possível ler os itens deste PDF. Tente novamente.";
  if (
    isAiSpendLimit(error) ||
    (error instanceof ApiError && error.status === 503)
  )
    return "A leitura do PDF está indisponível agora";
  if (error instanceof ApiError && error.status === 429)
    return "Limite de leituras por hora atingido. Tente mais tarde.";
  if (error instanceof ApiError && error.status === 403)
    return "Você não tem acesso para criar este rascunho.";
  if (error instanceof ApiError && error.status === 404)
    return "Triagem ou cliente não encontrado.";
  const refusal = definiteRefusals[problemType];
  if (
    error instanceof ApiError &&
    (error.status === 409 || error.status === 422) &&
    refusal
  )
    return refusal;
  return "Não foi possível confirmar o rascunho. Confira seus pedidos antes de tentar de novo.";
}

/**
 * Only a manager may propose a contract, only from a classified contract with
 * an identified customer, and only when the saved contract would reach the
 * same list the manager is sent to: sample triages feed sample contracts and
 * API triages feed API contracts.
 */
function canProposeContract(
  role: PortalRole,
  result: DocumentTriageResult,
  triageKind: DocumentTriageSource["kind"],
  contractsKind: ContractsSource["kind"],
) {
  return (
    role === "MANAGER" &&
    result.status === "classified" &&
    result.documentType === "contract" &&
    result.customer !== null &&
    triageKind === contractsKind
  );
}

export function DocumentTriageDetailPage({ role }: { role: PortalRole }) {
  const { id = "" } = useParams<{ id: string }>();
  return <DocumentTriageDetail key={id} id={id} role={role} />;
}

function DocumentTriageDetail({ id, role }: { id: string; role: PortalRole }) {
  const navigate = useNavigate();
  const location = useLocation();
  const discarded =
    (location.state as { contractProposalDiscarded?: boolean } | null)
      ?.contractProposalDiscarded === true;
  const source = useDocumentTriageSource();
  const contractsSource = useContractsSource();
  const ordersSource = useOrdersSource(role);
  const query = useTriage(source, id);
  const creation = useCreateOrderDraft(source, id);
  // Only the uploader of an other document can forward it; the server says who.
  const canAskForward =
    (role === "SELLER" || role === "MANAGER") &&
    query.data?.status === "classified" &&
    query.data.documentType === "other";
  const forwardState = useForwardState(source, id, canAskForward);
  const forwarding = useForwardDocument(source, id);
  const refusal = query.error ? triageReadRefusal(query.error) : undefined;
  const result = query.data;
  const canCreate =
    role === "SELLER" &&
    source.kind === ordersSource.kind &&
    query.data?.status === "classified" &&
    query.data.documentType === "order" &&
    query.data.customer !== null;

  function createDraft() {
    if (!canCreate || !query.data) return;
    const fileName = query.data.fileName;
    creation.create((answer) => {
      void navigate(`/pedidos/${answer.orderId}`, {
        state: { originFileName: fileName },
      });
    });
  }

  return (
    <div className="grid min-w-0 gap-6">
      <Eyebrow>{triageEyebrow}</Eyebrow>
      <TriageNotices isSample={source.kind === "example"} />
      <BackLink to={navigation.triage.path}>{navigation.triage.label}</BackLink>
      <div className="grid min-w-0 gap-4">
        <h1 className="font-display text-ink text-figure leading-tight font-bold">
          Resultado da triagem
        </h1>
        {discarded ? (
          <p
            role="status"
            className="border-ok bg-ok-bg text-ok rounded-md border px-3 py-2"
          >
            Proposta descartada. Nenhum contrato foi salvo.
          </p>
        ) : null}
        {/* Error before data: losing access hides what was already shown. */}
        {refusal ? (
          <TriageRefusalState>{refusal}</TriageRefusalState>
        ) : query.isError ? (
          <TriageErrorState onRetry={() => void query.refetch()} />
        ) : result ? (
          <TriageResult
            result={result}
            action={
              <div className="grid justify-items-start gap-2">
                <div className="flex flex-wrap items-start gap-2">
                  {canCreate ? (
                    <Button busy={creation.isBusy} onClick={createDraft}>
                      Criar rascunho do pedido
                    </Button>
                  ) : null}
                  {canProposeContract(
                    role,
                    result,
                    source.kind,
                    contractsSource.kind,
                  ) ? (
                    <ProposeContractAction
                      source={source}
                      triageId={result.id}
                      onProposed={(proposal) =>
                        void navigate(
                          `${navigation.triage.path}/${encodeURIComponent(result.id)}/contrato?proposta=${encodeURIComponent(proposal.id)}`,
                        )
                      }
                    />
                  ) : null}
                  <DownloadPdfButton
                    source={source}
                    id={result.id}
                    fileName={result.fileName}
                  />
                </div>
                {canAskForward && forwardState.data ? (
                  <ForwardPanel
                    state={forwardState.data}
                    suggestion={result.forwarding?.suggestedDestination ?? null}
                    busy={forwarding.isBusy}
                    error={forwarding.error}
                    onForward={forwarding.forward}
                  />
                ) : null}
                {canCreate && creation.error ? (
                  <p role="alert" className="text-bad text-sm font-semibold">
                    {draftFailure(creation.error)}
                  </p>
                ) : null}
              </div>
            }
          />
        ) : (
          <TriageLoadingState />
        )}
      </div>
    </div>
  );
}
