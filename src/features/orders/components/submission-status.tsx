import { useId } from "react";

import { Button } from "@/shared/ui/button";

import type { OrderDetail } from "../types/order";
import { CreditBlockNotice } from "./credit-block-notice";
import { OrderAlert, OrderNotice } from "./order-notice";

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
    case "SEND_ERROR":
      return (
        <div className="grid gap-3">
          <OrderAlert>Erro de envio</OrderAlert>
          <Button
            className="justify-self-start"
            disabled={disabled}
            busy={waiting}
            onClick={onRetry}
          >
            Tentar de novo
          </Button>
        </div>
      );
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
          credit={{ ...order.credit, totalCents: order.totalCents }}
        />
      ) : null;
    default:
      return null;
  }
}
