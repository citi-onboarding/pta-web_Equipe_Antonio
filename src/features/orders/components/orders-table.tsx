import { Link } from "react-router-dom";

import { formatCents } from "@/shared/lib/currency";
import { formatRecifeFullDateTime, parseAbsolute } from "@/shared/lib/datetime";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";

import type { OrderSummary } from "../types/order";
import { OrderStatusChip } from "./order-status-chip";

const linkClass = "text-azul underline underline-offset-4";

/** How much the total stands out. It is only emphasis: the value says it all. */
function totalDegree(cents: number) {
  if (cents > 20_000_00) return 2;
  return cents > 6_000_00 ? 1 : 0;
}

function needsAttention({ status }: OrderSummary) {
  return status === "AWAITING_FINANCE" || status === "SEND_ERROR";
}

function orderMoment(order: OrderSummary) {
  return formatRecifeFullDateTime(parseAbsolute(order.createdAt));
}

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
  const seller: DataTableColumn<OrderSummary> = {
    header: "Vendedor",
    cell: (order) => order.seller,
  };
  const columns: DataTableColumn<OrderSummary>[] = [
    {
      header: "Cliente",
      cell: (order) => (
        <button
          type="button"
          onClick={() => onCustomer(order.customer)}
          className={`text-left ${linkClass}`}
          aria-label={`Filtrar pedidos de ${order.customer.companyName}`}
        >
          {order.customer.companyName}
        </button>
      ),
    },
    {
      header: "Data e hora",
      cell: (order) => (
        <time dateTime={order.createdAt}>{orderMoment(order)}</time>
      ),
    },
    {
      header: "Total",
      cell: (order) => (
        <span
          className="order-total font-semibold"
          data-degree={totalDegree(order.totalCents)}
        >
          {formatCents(order.totalCents)}
        </span>
      ),
    },
    {
      header: "Status",
      labelled: false,
      wide: true,
      cell: (order) => <OrderStatusChip status={order.status} />,
    },
    {
      header: "Nº ERP",
      cell: (order) =>
        order.erpOrderNumber ?? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Sem número do ERP</span>
          </>
        ),
    },
    ...(showSeller ? [seller] : []),
    {
      header: "Pedido",
      labelled: false,
      cell: (order) => (
        <Link
          to={`/pedidos/${order.id}`}
          state={{ listSearch }}
          className={`font-semibold ${linkClass}`}
          aria-label={`Ver pedido de ${order.customer.companyName} de ${orderMoment(order)}`}
        >
          Ver pedido
        </Link>
      ),
    },
  ];
  return (
    <>
      <p className="text-ink-muted text-caption">
        Digite parte do nome do cliente para buscar em todos os pedidos.
      </p>
      <DataTable
        label="Pedidos"
        columns={columns}
        rows={orders}
        rowKey={(order) => order.id}
        needsAttention={needsAttention}
      />
    </>
  );
}
