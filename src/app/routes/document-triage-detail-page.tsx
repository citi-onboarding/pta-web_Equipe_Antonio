import { useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { DownloadPdfButton } from "@/features/document-triage/components/download-pdf-button";
import { TriageNotices } from "@/features/document-triage/components/triage-notices";
import { TriageResult } from "@/features/document-triage/components/triage-result";
import {
  TriageErrorState,
  TriageLoadingState,
  TriageRefusalState,
} from "@/features/document-triage/components/triage-states";
import { triageReadRefusal } from "@/features/document-triage/lib/read-refusal";
import { isAiSpendLimit } from "@/features/document-triage/lib/ai-spend-limit";
import { triageEyebrow } from "@/features/document-triage/lib/triage-labels";
import { useCreateOrderDraft } from "@/features/document-triage/queries/use-create-order-draft";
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
  "order-lines-not-found": "Nenhum item de pedido foi encontrado neste PDF.",
};

function draftFailure(error: Error) {
  if (
    isAiSpendLimit(error) ||
    (error instanceof ApiError && error.status === 503)
  )
    return "A leitura do PDF está indisponível agora";
  if (error instanceof ApiError && error.status === 429)
    return "Limite de leituras por hora atingido. Tente mais tarde.";
  if (error instanceof ApiError && error.status === 403)
    return "Você não tem acesso para criar este rascunho.";
  const refusal = definiteRefusals[orderProblem(error)?.type ?? ""];
  if (
    error instanceof ApiError &&
    (error.status === 409 || error.status === 422) &&
    refusal
  )
    return refusal;
  return "Não foi possível confirmar o rascunho. Confira seus pedidos antes de tentar de novo.";
}

export function DocumentTriageDetailPage({ role }: { role: PortalRole }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const source = useDocumentTriageSource();
  const ordersSource = useOrdersSource(role);
  const query = useTriage(source, id ?? "");
  const creation = useCreateOrderDraft(source);
  const creating = useRef(false);
  const refusal = query.error ? triageReadRefusal(query.error) : undefined;
  const canCreate =
    role === "SELLER" &&
    source.kind === ordersSource.kind &&
    query.data?.status === "classified" &&
    query.data.documentType === "order" &&
    query.data.customer !== null;

  function createDraft() {
    if (!canCreate || !query.data || creating.current) return;
    creating.current = true;
    const fileName = query.data.fileName;
    creation.mutate(query.data.id, {
      onSuccess: (answer) => {
        void navigate(`/pedidos/${answer.orderId}`, {
          state: { originFileName: fileName },
        });
      },
      onSettled: () => {
        creating.current = false;
      },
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
                    <Button busy={creation.isPending} onClick={createDraft}>
                      Criar rascunho do pedido
                    </Button>
                  ) : null}
                  <DownloadPdfButton
                    source={source}
                    id={query.data.id}
                    fileName={query.data.fileName}
                  />
                </div>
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
