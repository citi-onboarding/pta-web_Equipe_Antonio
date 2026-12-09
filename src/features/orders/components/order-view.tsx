import type { ReactNode } from "react";

import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";
import { PageHeading } from "@/shared/ui/page-heading";
import { SampleNotice } from "@/shared/ui/sample-notice";

import type { OrderDetail } from "../types/order";
import { OrderHistory } from "./order-history";
import { OrderStatusChip } from "./order-status-chip";

// Today's credit only helps while the order can still be blocked or released
// for credit; after that it would read as the credit the order was judged by.
const statusesWithCredit: ReadonlySet<OrderDetail["status"]> = new Set([
  "DRAFT",
  "CREDIT_BLOCKED",
  "AWAITING_FINANCE",
]);

export function OrderView({
  order,
  sample,
  actions,
}: {
  order: OrderDetail;
  sample: boolean;
  actions?: ReactNode;
}) {
  const { customer, status, items, totalCents, credit, history } = order;

  return (
    <div className="grid min-w-0 gap-4">
      <PageHeading title="Pedido" />
      {sample ? (
        <SampleNotice>
          Dados de exemplo · estes pedidos não vêm do servidor.
        </SampleNotice>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 break-words">
          {customer.companyName} ·{" "}
          <span className="tabular-nums">{customer.code}</span>
        </p>
        <OrderStatusChip status={status} />
      </div>
      {actions}
      <Card title="Itens do pedido">
        {items.length === 0 ? (
          <p>Nenhum item no pedido.</p>
        ) : (
          <ul className="divide-line divide-y">
            {items.map((item) => (
              <li
                key={item.productCode}
                className="grid min-w-0 gap-2 py-3 break-words"
              >
                <p className="font-semibold">{item.description}</p>
                <p className="tabular-nums">
                  <span>{item.productCode}</span> · {item.unit}
                </p>
                <dl className="flex flex-wrap gap-4 tabular-nums">
                  <div>
                    <dt>Quantidade</dt>
                    <dd>{item.quantity}</dd>
                  </div>
                  <div>
                    <dt>Preço unitário</dt>
                    <dd>{formatCents(item.unitPriceCents)}</dd>
                  </div>
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{formatCents(item.subtotalCents)}</dd>
                  </div>
                </dl>
                {item.needsReview ? (
                  <p className="text-warn">Para revisão</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 font-semibold tabular-nums">
          Total: {formatCents(totalCents)}
        </p>
      </Card>
      {credit && statusesWithCredit.has(status) ? (
        <Card title="Crédito do cliente hoje">
          <p className="tabular-nums">
            Disponível: {formatCents(credit.availableCents)}
          </p>
          {credit.exceedsCents > 0 ? (
            <p className="text-bad tabular-nums">
              O pedido excede o disponível em {formatCents(credit.exceedsCents)}
              .
            </p>
          ) : null}
          {status === "CREDIT_BLOCKED" ? (
            <p className="text-ink-muted">
              O bloqueio usou o crédito do momento do envio.
            </p>
          ) : null}
        </Card>
      ) : null}
      <OrderHistory history={history} />
    </div>
  );
}
