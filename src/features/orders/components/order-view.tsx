import type { ReactNode } from "react";

import { formatCents } from "@/shared/lib/currency";
import { moneyGlow } from "@/shared/lib/money-glow";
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
  const reference = Math.max(
    totalCents,
    credit?.availableCents ?? 0,
    ...items.map((item) => item.subtotalCents),
    1,
  );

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
          // On a narrow screen the table scrolls; the keyboard must reach it.
          <div
            className="overflow-x-auto"
            role="region"
            aria-label="Tabela dos itens do pedido"
            tabIndex={0}
          >
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <thead>
                <tr className="text-ink-muted text-xs tracking-wider uppercase">
                  <th scope="col" className="pb-2 font-semibold">
                    Produto
                  </th>
                  <th scope="col" className="pb-2 font-semibold">
                    Quantidade
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    Preço unitário
                  </th>
                  <th scope="col" className="pb-2 text-right font-semibold">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-line divide-y">
                {items.map((item) => (
                  <tr key={item.productCode} className="align-top">
                    <td className="min-w-0 py-3 pr-3 break-words">
                      <p className="font-semibold">{item.description}</p>
                      <p className="text-ink-muted text-sm tabular-nums">
                        {item.productCode}
                      </p>
                      {item.needsReview ? (
                        <p className="text-warn text-sm">Para revisão</p>
                      ) : null}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 pr-3 text-right whitespace-nowrap tabular-nums">
                      {formatCents(item.unitPriceCents)}
                    </td>
                    <td
                      className="text-azul-claro py-3 text-right font-semibold whitespace-nowrap tabular-nums"
                      style={moneyGlow(item.subtotalCents / reference, 0.6)}
                    >
                      {formatCents(item.subtotalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="border-line mt-3 flex flex-wrap items-baseline justify-between gap-3 border-t pt-4">
          <span className="font-display text-ink-muted font-semibold">
            Total
          </span>
          <span
            className="text-azul font-display text-3xl font-bold tabular-nums"
            style={moneyGlow(1, 1)}
          >
            {formatCents(totalCents)}
          </span>
        </div>
      </Card>
      <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
        {credit && statusesWithCredit.has(status) ? (
          <Card title="Crédito do cliente hoje">
            <dl className="grid gap-2 tabular-nums">
              <div className="flex justify-between gap-3">
                <dt>Total do pedido</dt>
                <dd
                  className="text-azul font-semibold"
                  style={moneyGlow(1, 0.8)}
                >
                  {formatCents(totalCents)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Limite disponível</dt>
                <dd
                  className="text-ink font-bold"
                  style={moneyGlow(credit.availableCents / reference, 0.5)}
                >
                  {formatCents(credit.availableCents)}
                </dd>
              </div>
              {credit.exceedsCents > 0 ? (
                <div className="text-warn flex justify-between gap-3">
                  <dt>Passa do limite em</dt>
                  <dd className="font-semibold">
                    {formatCents(credit.exceedsCents)}
                  </dd>
                </div>
              ) : null}
            </dl>
            {status === "CREDIT_BLOCKED" ? (
              <p className="text-ink-muted mt-3">
                O bloqueio usou o crédito do momento do envio.
              </p>
            ) : null}
          </Card>
        ) : null}
        <OrderHistory history={history} />
      </div>
    </div>
  );
}
