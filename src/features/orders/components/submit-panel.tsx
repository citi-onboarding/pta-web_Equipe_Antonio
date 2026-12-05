import { useEffect, useId, useRef } from "react";

import { Button } from "@/shared/ui/button";

import type { OrderSubmission } from "../queries/use-order-submission";
import type { OrderDetail } from "../types/order";
import { BlockReasonsNotice, CreditBlockNotice } from "./credit-block-notice";
import { PriceChangeReview } from "./price-change-review";

const retriedTooSoon =
  "O envio acabou de falhar. Aguarde cerca de 30 segundos e tente de novo.";

function lastRefusal({ history }: OrderDetail) {
  const last = history.at(-1);
  return last?.fromStatus === "SENDING" && last.toStatus === "DRAFT"
    ? last.note?.trim()
    : undefined;
}

function Alert({ children }: { children: string }) {
  return (
    <p role="alert" className="bg-bad-bg text-bad rounded-md p-4">
      <span aria-hidden="true">× </span>
      <span>{children}</span>
    </p>
  );
}

export function SubmitPanel({
  order,
  submission,
  itemsBusy = false,
}: {
  order: OrderDetail;
  submission: OrderSubmission;
  itemsBusy?: boolean;
}) {
  const { outcome, sending, locked, send, focusPending, focusSettled } =
    submission;
  const region = useRef<HTMLDivElement>(null);
  const emptyId = useId();
  const failure = outcome?.kind === "failed" ? outcome : null;
  const problem = failure?.problem;
  const busy = locked || itemsBusy;
  const inProgress = sending || order.status === "SENDING";

  // The activated button leaves the page; the result takes the focus it held.
  useEffect(() => {
    if (!focusPending()) return;
    if (document.activeElement === document.body) region.current?.focus();
    if (!inProgress && !locked) focusSettled();
  });

  const empty = order.items.length === 0;
  const review =
    order.status === "DRAFT" && problem?.kind === "prices-changed"
      ? problem
      : null;
  const refusal =
    order.status === "DRAFT" && problem?.kind !== "erp-refused"
      ? lastRefusal(order)
      : undefined;
  const sentNumber = order.erpOrderNumber ?? submission.sentNumber;

  function message() {
    switch (problem?.kind) {
      case "credit-blocked":
        return <CreditBlockNotice credit={problem.credit} />;
      case "blocked":
        return (
          <BlockReasonsNotice
            title="Envio bloqueado"
            reasons={problem.reasons}
            credit={problem.credit}
          />
        );
      case "not-eligible":
        return (
          <BlockReasonsNotice
            title="Não dá para reenviar agora"
            reasons={problem.reasons}
          />
        );
      case "erp-refused":
        return <Alert>{problem.detail}</Alert>;
      case "unconfirmed":
        return order.status === "SENT" ? null : (
          <Alert>{problem.message}</Alert>
        );
      case "refused":
      case "unexpected":
        return <Alert>{problem.message}</Alert>;
      case "being-sent":
        return failure?.action === "retry" &&
          !locked &&
          order.status === "SEND_ERROR" ? (
          <Alert>{retriedTooSoon}</Alert>
        ) : null;
      default:
        return null;
    }
  }

  function status() {
    if (inProgress) return <p role="status">Enviando…</p>;
    switch (order.status) {
      case "DRAFT":
        // A credit block is stored; the next read says whether it holds.
        if (review || (problem?.kind === "credit-blocked" && locked))
          return null;
        return (
          <div className="grid justify-items-start gap-2">
            <Button
              disabled={busy || empty}
              aria-describedby={empty ? emptyId : undefined}
              onClick={() => send({ action: "submit" })}
            >
              Enviar ao ERP
            </Button>
            {empty ? <p id={emptyId}>Adicione um item para enviar.</p> : null}
          </div>
        );
      case "SEND_ERROR":
        return (
          <div className="grid justify-items-start gap-3">
            <Alert>Erro de envio</Alert>
            <Button disabled={busy} onClick={() => send({ action: "retry" })}>
              Tentar de novo
            </Button>
          </div>
        );
      case "SENT":
        return (
          <div className="grid gap-3">
            <p
              role="status"
              className="bg-ok-bg text-ok rounded-md p-4 font-semibold tabular-nums"
            >
              <span aria-hidden="true">✓ </span>
              <span>
                {sentNumber
                  ? `Enviado ao ERP · nº ${sentNumber}`
                  : "Enviado ao ERP"}
              </span>
            </p>
            {outcome?.kind === "sent" && outcome.valuesChanged ? (
              <p role="alert" className="bg-warn-bg text-warn rounded-md p-4">
                <span aria-hidden="true">! </span>
                <span>
                  O ERP aplicou preços diferentes dos confirmados. O pedido
                  mostra os valores do ERP.
                </span>
              </p>
            ) : null}
          </div>
        );
      case "CREDIT_BLOCKED":
        return problem?.kind === "credit-blocked" || !order.credit ? null : (
          <CreditBlockNotice
            today
            credit={{ ...order.credit, totalCents: order.totalCents }}
          />
        );
      default:
        return null;
    }
  }

  return (
    <div ref={region} tabIndex={-1} className="grid min-w-0 gap-3">
      {inProgress ? null : message()}
      {refusal ? <Alert>{`Última recusa do ERP: ${refusal}`}</Alert> : null}
      {status()}
      {review ? (
        <PriceChangeReview
          changes={review.items}
          items={order.items}
          newTotalCents={review.newTotalCents}
          busy={busy}
          onConfirm={() => send({ action: "submit", quote: review.quote })}
        />
      ) : null}
    </div>
  );
}
