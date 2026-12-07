import { Link } from "react-router-dom";

import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";

import { waitingLabel } from "../lib/waiting-time";
import type { FinanceQueueOrder } from "../types/finance";

const headers = [
  "Cliente",
  "Vendedor",
  "Total",
  "Disponível",
  "Passou",
  "Justificativa",
  "Espera",
  "Decisão",
];
const cellClass = "min-w-0 break-words lg:p-2";
const labelClass = "text-ink-muted block lg:hidden";
// The link of the orders list, so the approver reads the items before deciding.
const linkClass =
  "text-azul text-left font-semibold underline underline-offset-4";

function Cell({
  label,
  wide = false,
  numeric = false,
  children,
}: {
  label: string;
  wide?: boolean;
  numeric?: boolean;
  children: React.ReactNode;
}) {
  return (
    <td
      role="cell"
      className={[wide && "col-span-2", cellClass, numeric && "tabular-nums"]
        .filter(Boolean)
        .join(" ")}
    >
      <span aria-hidden="true" className={labelClass}>
        {label}
      </span>
      {children}
    </td>
  );
}

/**
 * The orders waiting for finance, in the server order (oldest first). Money
 * comes only through the shared formatter; the justification is plain text.
 */
export function FinanceQueueTable({
  orders,
  now,
  decision,
}: {
  orders: readonly FinanceQueueOrder[];
  now: Date;
  /** The controls that decide one order, shown in its last cell. */
  decision: (order: FinanceQueueOrder) => React.ReactNode;
}) {
  return (
    <table
      role="table"
      aria-label="Pedidos aguardando o financeiro"
      className="block w-full text-left text-sm lg:table lg:table-fixed lg:border-collapse"
    >
      <thead
        role="rowgroup"
        className="sr-only lg:not-sr-only lg:table-header-group"
      >
        <tr role="row" className="border-line border-b">
          {headers.map((label) => (
            <th
              key={label}
              role="columnheader"
              scope="col"
              className="p-2 font-semibold"
            >
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="grid gap-3 lg:table-row-group">
        {orders.map((order) => (
          <tr
            key={order.id}
            role="row"
            className="ui-list-item border-line bg-surface grid grid-cols-2 gap-3 rounded-md border p-3 align-top lg:table-row lg:rounded-none lg:border-0 lg:border-b lg:p-0"
          >
            <Cell label="Cliente" wide>
              <span className="block min-w-0 font-semibold break-words">
                {order.customer.companyName}
              </span>
              <span className="text-ink-muted block min-w-0 tabular-nums">
                {order.customer.code}
              </span>
              <Link
                to={`/pedidos/${order.id}`}
                className={linkClass}
                aria-label={`Ver pedido de ${order.customer.companyName}`}
              >
                Ver pedido
              </Link>
            </Cell>
            <Cell label="Vendedor" wide>
              {order.seller}
            </Cell>
            <Cell label="Total" numeric>
              <span className="font-semibold">
                {formatCents(order.totalCents)}
              </span>
            </Cell>
            <Cell label="Disponível" numeric>
              {formatCents(order.availableCents)}
            </Cell>
            <Cell label="Passou" numeric>
              {formatCents(order.exceedsCents)}
            </Cell>
            <Cell label="Justificativa" wide>
              <span className="block min-w-0 break-words">
                {order.justification}
              </span>
            </Cell>
            <Cell label="Espera" wide numeric>
              <span className="block">
                {waitingLabel(order.forwardedAt, now)}
              </span>
              <time
                className="text-ink-muted block"
                dateTime={order.forwardedAt}
              >
                {formatRecifeDateTime(parseAbsolute(order.forwardedAt))}
              </time>
            </Cell>
            <Cell label="Decisão" wide>
              {decision(order)}
            </Cell>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
