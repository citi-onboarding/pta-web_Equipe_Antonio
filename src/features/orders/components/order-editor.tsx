import { Link } from "react-router-dom";

import { PageHeading } from "@/shared/ui/page-heading";

import { draftNotSentNotice } from "../lib/draft-not-sent-notice";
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
  wantedQuantities,
  onQuantity,
  onRemove,
  saving,
  recovering,
  failedSaves,
  error,
  addedMessage,
  sendLocked = false,
  notSentNotice = false,
  refusedCodes,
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
  wantedQuantities: ReadonlyMap<string, number>;
  onQuantity: (code: string, quantity: number) => void;
  onRemove: (code: string) => void;
  saving: boolean;
  recovering: boolean;
  failedSaves: number;
  error: string | null;
  addedMessage: string | null;
  /** No item changes while the order is being sent. */
  sendLocked?: boolean;
  /** Sending from the portal is off: tell the seller to use the usual channel. */
  notSentNotice?: boolean;
  /** Products the ERP refused in the last send, marked in their lines. */
  refusedCodes?: readonly string[];
  onUnsaved: (code: string, unsaved: boolean) => void;
}) {
  // Locked: no edit can be saved, so the actions look unavailable. A save in
  // progress only makes them wait, without changing their look.
  const locked = recovering || order.status !== "DRAFT" || sendLocked;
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
      {order.status === "DRAFT" && notSentNotice ? (
        <p>{draftNotSentNotice}</p>
      ) : null}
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
        busy={saving}
        locked={locked}
        orderCodes={order.items.map((item) => item.productCode)}
        addedMessage={addedMessage}
      />
      {error ? <p role="alert">{error}</p> : null}
      {/* Always mounted, so screen readers announce each save. */}
      <p role="status" className="empty:hidden">
        {recovering
          ? "Conferindo o rascunho salvo…"
          : saving
            ? "Salvando pedido…"
            : ""}
      </p>
      <OrderItemsTable
        items={order.items}
        wantedQuantities={wantedQuantities}
        onQuantity={onQuantity}
        onRemove={onRemove}
        busy={saving}
        locked={locked}
        failedSaves={failedSaves}
        refusedCodes={refusedCodes}
        onUnsaved={onUnsaved}
      />
      <CreditSummary order={order} />
    </div>
  );
}
