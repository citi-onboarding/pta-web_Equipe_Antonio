import { useEffect, useId, useState } from "react";

import { Button } from "@/shared/ui/button";

import { lastEnteredAt, remainingWait } from "../lib/order-history";
import type { OrderDetail } from "../types/order";
import { CreditBlockNotice } from "./credit-block-notice";
import { OrderAlert, OrderNotice } from "./order-notice";

/** The server does not call the ERP again within 30 s of a send error. */
const retryWaitMs = 30_000;

/**
 * "Tentar de novo" after a send error, off for the first 30 seconds with a
 * notice. The timer only releases the button; it never sends.
 */
function SendErrorRetry({
  failedAt,
  disabled,
  waiting,
  onRetry,
}: {
  failedAt: number | undefined;
  disabled: boolean;
  waiting: boolean;
  onRetry: () => void;
}) {
  const waitId = useId();
  const [releaseAt] = useState(() =>
    failedAt === undefined
      ? 0
      : Date.now() + remainingWait(failedAt, retryWaitMs, Date.now()),
  );
  const [early, setEarly] = useState(() => Date.now() < releaseAt);
  useEffect(() => {
    if (!early) return;
    const timer = setTimeout(
      () => setEarly(false),
      Math.max(0, releaseAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [early, releaseAt]);

  return (
    <div className="grid gap-3">
      <OrderAlert>Erro de envio</OrderAlert>
      <Button
        className="justify-self-start"
        disabled={disabled || early}
        busy={waiting}
        aria-describedby={early ? waitId : undefined}
        onClick={onRetry}
      >
        Tentar de novo
      </Button>
      {early ? (
        <p id={waitId} className="text-ink-muted">
          Aguarde alguns segundos para tentar de novo.
        </p>
      ) : null}
    </div>
  );
}

/** What the order's status shows and offers while nothing is being sent. */
export function SubmissionStatus({
  order,
  disabled,
  waiting,
  describedBy,
  sentNumber,
  valuesChanged,
  onSend,
  onRetry,
}: {
  order: OrderDetail;
  disabled: boolean;
  /** A save in progress: clicks wait without the buttons looking off. */
  waiting: boolean;
  /** The text that explains why sending is locked, if one is shown. */
  describedBy?: string;
  sentNumber: number | undefined;
  valuesChanged: boolean;
  onSend: () => void;
  onRetry: () => void;
}) {
  const emptyId = useId();

  switch (order.status) {
    case "DRAFT": {
      const empty = order.items.length === 0;
      return (
        <div className="grid justify-items-start gap-2">
          <Button
            disabled={disabled || empty}
            busy={waiting}
            aria-describedby={empty ? emptyId : describedBy}
            onClick={onSend}
          >
            Enviar ao ERP
          </Button>
          {empty ? <p id={emptyId}>Adicione um item para enviar.</p> : null}
        </div>
      );
    }
    case "SEND_ERROR": {
      const failedAt = lastEnteredAt(order, "SEND_ERROR");
      return (
        <SendErrorRetry
          key={failedAt ?? "unknown"}
          failedAt={failedAt}
          disabled={disabled}
          waiting={waiting}
          onRetry={onRetry}
        />
      );
    }
    // Reached only once the wait has been too long; the server decides again.
    case "SENDING":
      return (
        <div className="grid justify-items-start">
          <Button disabled={disabled} busy={waiting} onClick={onRetry}>
            Tentar de novo
          </Button>
        </div>
      );
    case "SENT":
      return (
        <div className="grid gap-3">
          <OrderNotice tone="ok" role="status">
            <p>
              {sentNumber
                ? `Enviado ao ERP · nº ${sentNumber}`
                : "Enviado ao ERP"}
            </p>
          </OrderNotice>
          {valuesChanged ? (
            <OrderNotice tone="warn" role="alert">
              <p>
                O ERP aplicou preços diferentes dos confirmados. O pedido mostra
                os valores do ERP.
              </p>
            </OrderNotice>
          ) : null}
        </div>
      );
    case "CREDIT_BLOCKED":
      return order.credit ? (
        <CreditBlockNotice
          today
          source={order.credit.source}
          credit={{ ...order.credit, totalCents: order.totalCents }}
        />
      ) : null;
    default:
      return null;
  }
}
