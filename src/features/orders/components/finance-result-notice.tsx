import { reasonText } from "../lib/block-reason-text";
import type { DecisionOutcome } from "../queries/use-finance-decisions";

import { OrderNotice } from "./order-notice";

const approvalReasonText = {
  ...reasonText,
  CUSTOMER_TRANSFERRED:
    "O cliente não está mais na carteira do vendedor deste pedido.",
};

/** What the last decision came to, in fixed text and never the server's own. */
export function FinanceResultNotice({ outcome }: { outcome: DecisionOutcome }) {
  if (outcome.kind === "approved")
    return (
      <OrderNotice tone="ok" role="status">
        <p>
          Pedido de {outcome.customer} aprovado e enviado ao ERP · nº{" "}
          {outcome.erpOrderNumber}
        </p>
        {outcome.valuesChanged ? (
          <p className="font-normal">
            O ERP aplicou preços diferentes dos confirmados.
          </p>
        ) : null}
      </OrderNotice>
    );
  if (outcome.kind === "rejected")
    return (
      <OrderNotice tone="ok" role="status">
        <p>Pedido de {outcome.customer} recusado.</p>
      </OrderNotice>
    );

  const { problem } = outcome;
  switch (problem.kind) {
    case "already-decided":
      return (
        <OrderNotice tone="warn" role="alert">
          <p>{problem.message}</p>
          {problem.beingSent ? (
            <p className="font-normal">Ele está sendo enviado ao ERP agora.</p>
          ) : null}
        </OrderNotice>
      );
    case "not-eligible":
      return (
        <OrderNotice tone="bad" role="alert">
          <p>Não foi possível aprovar este pedido.</p>
          <ul className="grid gap-1 font-normal">
            {problem.reasons.map((reason) => (
              <li key={reason}>{approvalReasonText[reason]}</li>
            ))}
          </ul>
          <p className="font-normal">
            O pedido continua na fila. Se a situação do cliente não mudar,
            recuse com o motivo para avisar o vendedor.
          </p>
        </OrderNotice>
      );
    case "erp-refused":
      return (
        <OrderNotice tone="bad" role="alert">
          <p>O ERP recusou o pedido: {problem.detail}</p>
          <p className="font-normal">
            O pedido voltou para rascunho e esta aprovação foi usada.
          </p>
        </OrderNotice>
      );
    case "send-failed":
      return (
        <OrderNotice tone="bad" role="alert">
          <p>
            O envio ao ERP falhou e o pedido ficou com erro de envio. O vendedor
            pode tentar de novo.
          </p>
        </OrderNotice>
      );
    default:
      return (
        <OrderNotice tone="bad" role="alert">
          <p>{problem.message}</p>
        </OrderNotice>
      );
  }
}
