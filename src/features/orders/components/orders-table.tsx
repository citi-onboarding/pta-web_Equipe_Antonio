import { Link } from "react-router-dom";

import { formatCents } from "@/shared/lib/currency";
import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";

import type { OrderSummary } from "../types/order";
import { OrderStatusChip } from "./order-status-chip";

const trailingHeaders = ["Data", "Total", "Status", "Nº ERP", "Pedido"];
const cellClass = "min-w-0 break-words lg:p-2";
const linkClass =
  "text-azul text-left font-semibold underline underline-offset-4";

export function OrdersTable({
  orders,
  listSearch,
  onCustomer,
  showSeller = false,
}: {
  orders: readonly OrderSummary[];
  listSearch: string;
  onCustomer: (customer: OrderSummary["customer"]) => void;
  showSeller?: boolean;
}) {
  // `seller` is the seller's code, so the column only helps teams that see
  // several sellers' orders.
  const headers = showSeller
    ? ["Cliente", "Vendedor", ...trailingHeaders]
    : ["Cliente", ...trailingHeaders];
  return (
    <>
      <p>Escolha o nome de um cliente para ver só os pedidos dele.</p>
      <table
        role="table"
        aria-label="Pedidos"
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
          {orders.map((order) => {
            const date = formatRecifeDateTime(parseAbsolute(order.createdAt));
            return (
              <tr
                key={order.id}
                role="row"
                className="ui-list-item border-line bg-surface grid grid-cols-2 gap-3 rounded-md border p-3 align-top lg:table-row lg:rounded-none lg:border-0 lg:border-b lg:p-0"
              >
                <td role="cell" className={`col-span-2 ${cellClass}`}>
                  <button
                    type="button"
                    onClick={() => onCustomer(order.customer)}
                    className={linkClass}
                    aria-label={`Filtrar pedidos de ${order.customer.companyName}`}
                  >
                    {order.customer.companyName}
                  </button>
                </td>
                {showSeller ? (
                  <td role="cell" className={`col-span-2 ${cellClass}`}>
                    <span
                      aria-hidden="true"
                      className="text-ink-muted block lg:hidden"
                    >
                      Vendedor
                    </span>
                    {order.seller}
                  </td>
                ) : null}
                <td role="cell" className={`${cellClass} tabular-nums`}>
                  <span
                    aria-hidden="true"
                    className="text-ink-muted block lg:hidden"
                  >
                    Data
                  </span>
                  <time dateTime={order.createdAt}>{date}</time>
                </td>
                <td role="cell" className={`${cellClass} tabular-nums`}>
                  <span
                    aria-hidden="true"
                    className="text-ink-muted block lg:hidden"
                  >
                    Total
                  </span>
                  <span className="font-semibold">
                    {formatCents(order.totalCents)}
                  </span>
                </td>
                <td role="cell" className={`col-span-2 ${cellClass}`}>
                  <OrderStatusChip status={order.status} />
                </td>
                <td role="cell" className={`${cellClass} tabular-nums`}>
                  <span
                    aria-hidden="true"
                    className="text-ink-muted block lg:hidden"
                  >
                    Nº ERP
                  </span>
                  {order.erpOrderNumber === null ? (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">Sem número do ERP</span>
                    </>
                  ) : (
                    order.erpOrderNumber
                  )}
                </td>
                <td role="cell" className={cellClass}>
                  <Link
                    to={`/pedidos/${order.id}`}
                    state={{ listSearch }}
                    className={linkClass}
                    aria-label={`Abrir pedido de ${order.customer.companyName} de ${date}`}
                  >
                    Abrir
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
