import { useNavigate, useParams } from "react-router-dom";

import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { ForwardPanel } from "@/features/document-triage/components/forward-panel";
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
import { orderProblem } from "@/features/orders/lib/order-problems";
import { ApiError } from "@/shared/lib/api/errors";
import { BackLink } from "@/shared/ui/back-link";
import { Button } from "@/shared/ui/button";
import { Eyebrow } from "@/shared/ui/page-heading";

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

export function DocumentTriageDetailPage({ role }: { role: PortalRole }) {
  const { id = "" } = useParams<{ id: string }>();
  return <DocumentTriageDetail key={id} id={id} role={role} />;
}

function DocumentTriageDetail({ id, role }: { id: string; role: PortalRole }) {
  const navigate = useNavigate();
  const source = useDocumentTriageSource();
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
        {/* Error before data: losing access hides what was already shown. */}
        {refusal ? (
          <TriageRefusalState>{refusal}</TriageRefusalState>
        ) : query.isError ? (
          <TriageErrorState onRetry={() => void query.refetch()} />
        ) : query.data ? (
          <TriageResult
            result={query.data}
            action={
              <div className="grid justify-items-start gap-2">
                <div className="flex flex-wrap items-start gap-2">
                  {canCreate ? (
                    <Button busy={creation.isBusy} onClick={createDraft}>
                      Criar rascunho do pedido
                    </Button>
                  ) : null}
                  <DownloadPdfButton
                    source={source}
                    id={query.data.id}
                    fileName={query.data.fileName}
                  />
                </div>
                {canAskForward && forwardState.data ? (
                  <ForwardPanel
                    state={forwardState.data}
                    suggestion={
                      query.data.forwarding?.suggestedDestination ?? null
                    }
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
