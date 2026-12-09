import { useId } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";
import { StatusChip } from "@/shared/ui/status-chip";

import { formatExceededPercent } from "../lib/approval-ceiling";
import { waitingLabel } from "../lib/waiting-time";
import type { FinanceQueueOrder } from "../types/finance";

// The link of the orders list, so the approver reads the items before deciding.
const linkClass =
  "text-azul text-caption w-fit font-semibold underline underline-offset-4";
// Stack the figures on phones and let wider cards share the row.
const figureClass =
  "flex min-w-0 items-baseline justify-between gap-4 @lg:grid @lg:justify-center @lg:justify-items-center @lg:gap-1";
const figureValueClass =
  "font-display text-xl leading-tight font-extrabold tabular-nums @lg:text-record";

/**
 * The available part and the excess side by side. Both grow from their
 * amounts, so they always fill the bar; a part without amount is left out.
 */
function QueueBar({ order }: { order: FinanceQueueOrder }) {
  const parts = [
    { part: "available", cents: order.availableCents },
    { part: "exceeds", cents: order.exceedsCents },
  ].filter(({ cents }) => cents > 0);
  return (
    <div aria-hidden="true" className="queue-bar">
      {parts.map(({ part, cents }) => (
        <span
          key={part}
          className="queue-part"
          data-part={part}
          style={{ flexGrow: cents }}
        />
      ))}
    </div>
  );
}

function QueueCard({
  order,
  now,
  children,
}: {
  order: FinanceQueueOrder;
  now: Date;
  children: ReactNode;
}) {
  const nameId = useId();
  const customer = order.customer.companyName;
  const excessShare =
    order.exceedsBasisPoints === null
      ? "sem limite"
      : `${formatExceededPercent(order.exceedsBasisPoints)} do limite`;
  const excess = formatCents(order.exceedsCents);
  return (
    <article
      aria-labelledby={nameId}
      className="border-line bg-surface-raised shadow-card @container grid min-w-0 gap-4 rounded-lg border p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="grid min-w-0 gap-1">
          <h2
            id={nameId}
            className="font-display text-ink min-w-0 text-lg leading-6 font-bold break-words"
          >
            {customer}
          </h2>
          <p className="text-ink-muted text-caption min-w-0 break-words tabular-nums">
            {order.customer.code} · {order.seller}
          </p>
          <Link
            to={`/pedidos/${order.id}`}
            className={linkClass}
            aria-label={`Ver pedido de ${customer}`}
          >
            Ver pedido
          </Link>
        </div>
        <div className="grid justify-items-start gap-1 sm:justify-items-end">
          <StatusChip
            tone="warn"
            icon="clock"
            label={`Espera ${waitingLabel(order.forwardedAt, now)}`}
          />
          <p className="text-ink-muted text-caption tabular-nums">
            desde{" "}
            <time dateTime={order.forwardedAt}>
              {formatRecifeDateTime(parseAbsolute(order.forwardedAt))}
            </time>
          </p>
        </div>
      </div>
      <dl className="grid gap-2 @lg:grid-cols-2 @lg:gap-4 @2xl:grid-cols-4">
        <div className={figureClass}>
          <dt className="text-ink-muted text-sm">Limite</dt>
          <dd className={`${figureValueClass} text-ink`}>
            {formatCents(order.creditLimitCents)}
          </dd>
        </div>
        <div className={figureClass}>
          <dt className="text-ink-muted text-sm">Total</dt>
          <dd className={`${figureValueClass} text-ink`}>
            {formatCents(order.totalCents)}
          </dd>
        </div>
        <div className={figureClass}>
          <dt className="text-ink-muted text-sm">Disponível</dt>
          <dd className={`${figureValueClass} text-ink`}>
            {formatCents(order.availableCents)}
          </dd>
        </div>
        <div className={figureClass}>
          <dt className="text-ink-muted text-sm">Passou</dt>
          <dd
            className={`${figureValueClass} ${order.exceedsCents > 0 ? "text-bad" : "text-ink"}`}
          >
            {order.exceedsCents > 0 ? `${excess} · ${excessShare}` : excess}
          </dd>
        </div>
      </dl>
      <QueueBar order={order} />
      <dl className="grid min-w-0 gap-1">
        <dt className="text-ink-muted text-sm">Justificativa</dt>
        <dd className="text-ink min-w-0 break-words">{order.justification}</dd>
      </dl>
      {children}
    </article>
  );
}

/**
 * The orders waiting for finance, in the server order (oldest first). Money
 * comes only through the shared formatter; the justification is plain text.
 */
export function FinanceQueueList({
  orders,
  now,
  decision,
}: {
  orders: readonly FinanceQueueOrder[];
  now: Date;
  /** The controls that decide one order, at the end of its card. */
  decision: (order: FinanceQueueOrder) => ReactNode;
}) {
  return (
    <ul aria-label="Pedidos aguardando o financeiro" className="grid gap-6">
      {orders.map((order) => (
        <li key={order.id} className="ui-list-item min-w-0">
          <QueueCard order={order} now={now}>
            {decision(order)}
          </QueueCard>
        </li>
      ))}
    </ul>
  );
}
