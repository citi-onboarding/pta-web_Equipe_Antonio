import { Link } from "react-router-dom";

import { PageHeading } from "@/shared/ui/page-heading";

import type { Order, Product } from "../types/order";
import { CreditSummary } from "./credit-summary";
import { OrderItemsTable } from "./order-items-table";
import { ProductSearch } from "./product-search";

export function OrderEditor({
  order,
  sample,
  search,
  onSearch,
  products,
  searching,
  searchError,
  onRetrySearch,
  onAdd,
  onQuantity,
  onRemove,
  saving,
  recovering,
  failedSaves,
  error,
  locked = false,
  onUnsaved,
}: {
  order: Order;
  sample: boolean;
  search: string;
  onSearch: (value: string) => void;
  products: Product[];
  searching: boolean;
  searchError: boolean;
  onRetrySearch: () => void;
  onAdd: (product: Product, quantity: string) => void;
  onQuantity: (code: string, quantity: string) => void;
  onRemove: (code: string) => void;
  saving: boolean;
  recovering: boolean;
  failedSaves: number;
  error: string | null;
  /** No item changes while the order is being sent. */
  locked?: boolean;
  onUnsaved: (code: string, unsaved: boolean) => void;
}) {
  const busy = saving || recovering || locked || order.status !== "DRAFT";
  return (
    <div className="grid min-w-0 gap-6">
      <Link
        className="text-azul w-fit font-semibold underline underline-offset-4"
        to={`/clientes/${encodeURIComponent(order.customer.code)}`}
      >
        ← Ficha do cliente
      </Link>
      <PageHeading
        title={order.status === "DRAFT" ? "Pedido em montagem" : "Pedido"}
      />
      <p className="text-ink-muted">
        {order.customer.companyName} ·{" "}
        <span className="tabular-nums">{order.customer.code}</span>
      </p>
      {sample ? (
        <p
          role="note"
          className="border-line rounded-md border border-dashed px-3 py-2 text-sm font-medium"
        >
          Dados de exemplo · este rascunho não fica salvo ao fechar a aba.
        </p>
      ) : null}
      {order.status !== "DRAFT" ? (
        <p role="alert">Este pedido não está mais em montagem.</p>
      ) : null}
      <ProductSearch
        search={search}
        onSearch={onSearch}
        products={products}
        loading={searching}
        failed={searchError}
        onRetry={onRetrySearch}
        onAdd={onAdd}
        busy={busy}
      />
      {error ? <p role="alert">{error}</p> : null}
      {recovering ? (
        <p role="status">Conferindo o rascunho salvo…</p>
      ) : saving ? (
        <p role="status">Salvando pedido…</p>
      ) : null}
      <OrderItemsTable
        items={order.items}
        onQuantity={onQuantity}
        onRemove={onRemove}
        busy={busy}
        failedSaves={failedSaves}
        onUnsaved={onUnsaved}
      />
      <CreditSummary order={order} />
    </div>
  );
}
