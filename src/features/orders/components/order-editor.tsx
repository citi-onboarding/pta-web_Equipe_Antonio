import type { ReactNode } from "react";

import type { OrderImport } from "@/shared/lib/order-import";
import { BackLink } from "@/shared/ui/back-link";
import { PageHeading } from "@/shared/ui/page-heading";
import { Button } from "@/shared/ui/button";
import { SampleNotice } from "@/shared/ui/sample-notice";

import { draftNotSentNotice } from "../lib/draft-not-sent-notice";
import type { CreditSource, Order, Product } from "../types/order";
import { CreditSummary } from "./credit-summary";
import {
  OrderItemsTable,
  type OrderQuantityChangeHandler,
} from "./order-items-table";
import { ProductSearch } from "./product-search";

export function OrderEditor({
  order,
  creditSource,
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
  originFileName,
  importLines = [],
  importPanel,
  importLoading = false,
  importError = false,
  onRetryImport,
}: {
  order: Order;
  creditSource?: CreditSource;
  sample: boolean;
  search: string;
  onSearch: (value: string) => void;
  products: Product[];
  searching: boolean;
  searchError: boolean;
  onRetrySearch: () => void;
  onAdd: (product: Product, quantity: string) => void;
  wantedQuantities: ReadonlyMap<string, number>;
  onQuantity: OrderQuantityChangeHandler;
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
  originFileName?: string;
  importLines?: OrderImport["lines"];
  /** The review of the PDF lines, when the draft has them. */
  importPanel?: ReactNode;
  importLoading?: boolean;
  importError?: boolean;
  onRetryImport?: () => void;
}) {
  // Locked: no edit can be saved, so the actions look unavailable. A save in
  // progress only makes them wait, without changing their look.
  const locked = recovering || order.status !== "DRAFT" || sendLocked;
  return (
    <div className="grid min-w-0 gap-6">
      <BackLink to={`/clientes/${encodeURIComponent(order.customer.code)}`}>
        Ficha do cliente
      </BackLink>
      <PageHeading
        title={order.status === "DRAFT" ? "Pedido em montagem" : "Pedido"}
      />
      <p className="text-ink-muted">
        {order.customer.companyName} ·{" "}
        <span className="tabular-nums">{order.customer.code}</span>
      </p>
      {originFileName ? (
        <p
          role="note"
          className="border-line bg-surface-alt rounded-md border px-3 py-2 break-words"
        >
          Rascunho criado a partir de {originFileName}
        </p>
      ) : null}
      {importLoading ? (
        <p role="status" className="ui-loading-status text-ink-muted">
          Carregando linhas do PDF…
        </p>
      ) : null}
      {importError ? (
        <div role="alert" className="grid justify-items-start gap-2">
          <p>Não foi possível carregar as linhas do PDF.</p>
          <Button variant="secondary" onClick={onRetryImport}>
            Tentar carregar linhas
          </Button>
        </div>
      ) : null}
      {importPanel}
      {order.status === "DRAFT" && notSentNotice ? (
        <p>{draftNotSentNotice}</p>
      ) : null}
      {sample ? (
        <SampleNotice>
          Dados de exemplo · este rascunho não fica salvo ao fechar a aba.
        </SampleNotice>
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
        importLines={importLines}
        onUnsaved={onUnsaved}
      />
      <CreditSummary order={order} creditSource={creditSource} />
    </div>
  );
}
