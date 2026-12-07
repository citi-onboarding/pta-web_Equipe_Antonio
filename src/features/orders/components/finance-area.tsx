import { useEffect, useRef } from "react";

import { lastRejectionNote } from "../lib/order-rejection";
import type { OrderForwarding } from "../queries/use-forward-order";
import type { OrderDetail, OrderStatusChange } from "../types/order";
import { ForwardToFinancePanel } from "./forward-to-finance-panel";
import { OrderAlert, OrderNotice } from "./order-notice";

/**
 * What the order page shows about finance: the way to forward a credit-blocked
 * order, that it waits for a decision, or why it was rejected. It does not
 * depend on whether the server sends orders: forwarding makes no ERP call.
 */
export function FinanceArea({
  order,
  role,
  forwarding,
}: {
  order: OrderDetail;
  role: OrderStatusChange["changedBy"]["role"];
  forwarding: OrderForwarding;
}) {
  const region = useRef<HTMLDivElement>(null);
  const { focusPending, focusSettled } = forwarding;
  const waiting = order.status === "AWAITING_FINANCE";

  // The panel leaves the page once forwarded; the notice takes the focus it held.
  useEffect(() => {
    if (!focusPending() || !waiting) return;
    region.current?.focus();
    focusSettled();
  });

  const canForward =
    role === "SELLER" &&
    order.status === "CREDIT_BLOCKED" &&
    order.credit !== null &&
    order.isOwner !== false;
  const reason = lastRejectionNote(order);

  if (!canForward && !waiting && order.status !== "REJECTED") return null;
  return (
    <div ref={region} tabIndex={-1} className="grid min-w-0 gap-3">
      {canForward ? (
        <ForwardToFinancePanel
          pending={forwarding.pending}
          failure={forwarding.message}
          onSubmit={forwarding.forward}
        />
      ) : null}
      {waiting ? (
        <OrderNotice tone="warn" role="status">
          <p className="font-display font-bold">Aguardando financeiro</p>
          <p className="font-normal">
            O financeiro vai aprovar ou recusar este pedido.
          </p>
        </OrderNotice>
      ) : null}
      {order.status === "REJECTED" ? (
        <OrderAlert>
          {reason
            ? `Recusado pelo financeiro: ${reason}`
            : "Recusado pelo financeiro."}
        </OrderAlert>
      ) : null}
    </div>
  );
}
