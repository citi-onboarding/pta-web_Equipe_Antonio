import { useEffect, useEffectEvent, useId, useState, type Ref } from "react";

import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { Button } from "@/shared/ui/button";

import type { OrderListFilters } from "../lib/order-list-filters";
import { orderStatusPresentation } from "../lib/order-status";
import { orderStatusSchema } from "../types/order";

type CustomerChoice = { code: string; companyName: string };
type OrdersFiltersProps = {
  filters: OrderListFilters;
  appliedSearch: string;
  statusRef: Ref<HTMLSelectElement>;
  customerName?: string;
  canFilterSeller: boolean;
  sellers: readonly string[];
  customers: readonly CustomerChoice[];
  customerSearch: string;
  customerSearchPending: boolean;
  customerSearchError: boolean;
  onSearch: (text: string) => void;
  onCustomer: (customer?: CustomerChoice) => void;
  /**
   * Applies a change to the filters the page holds now, not to the ones of
   * the last render, so changes made in the same instant build on each other.
   */
  onApply: (change: (current: OrderListFilters) => OrderListFilters) => void;
  onClear: () => void;
};

/** How long a typed seller waits before it filters the list. */
export const SELLER_FILTER_DELAY_MS = 600;

const fieldClass =
  "border-line-forte bg-surface text-ink min-w-0 rounded-md border px-3 py-2";
const labelClass = "font-display text-ink-muted text-sm font-semibold";

export function OrdersFilters({
  filters,
  appliedSearch,
  statusRef,
  customerName,
  canFilterSeller,
  sellers,
  customers,
  customerSearch,
  customerSearchPending,
  customerSearchError,
  onSearch,
  onCustomer,
  onApply,
  onClear,
}: OrdersFiltersProps) {
  const sellerListId = useId();
  const appliedSeller = filters.seller ?? "";
  // The status applies when chosen. The seller is typed, so it applies after
  // a pause (or Enter); until then the field keeps the text.
  const [seller, setSeller] = useState({
    appliedSearch,
    base: appliedSeller,
    text: appliedSeller,
  });
  // Follow the URL while keeping the focused control mounted. A seller the
  // user typed and that is not applied yet keeps its text when another
  // control (status, customer, page) changes the URL; an untouched field
  // follows the URL, so back and forward still restore it.
  if (seller.appliedSearch !== appliedSearch)
    setSeller({
      appliedSearch,
      base: appliedSeller,
      text: seller.text === seller.base ? appliedSeller : seller.text,
    });

  function applyWith(changes: { status?: string; seller?: string }) {
    onApply((current) => {
      const nextStatus = orderStatusSchema.safeParse(
        changes.status ?? current.status ?? "",
      ).data;
      const sellerCode = (changes.seller ?? current.seller ?? "").trim();
      return {
        ...(current.customer ? { customer: current.customer } : {}),
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(canFilterSeller && sellerCode ? { seller: sellerCode } : {}),
        page: 1,
      };
    });
  }

  const settledSeller = useDebouncedValue(seller.text, SELLER_FILTER_DELAY_MS);
  const applySettledSeller = useEffectEvent((text: string) => {
    if (!canFilterSeller || text !== seller.text) return;
    if (text.trim() === appliedSeller) return;
    applyWith({ seller: text });
  });
  useEffect(() => {
    applySettledSeller(settledSeller);
  }, [settledSeller]);

  return (
    <form
      className="border-line bg-surface-raised grid min-w-0 gap-4 rounded-lg border p-4"
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="grid min-w-0 content-start gap-2">
          <label className="grid min-w-0 gap-1">
            <span className={labelClass}>Buscar cliente</span>
            <input
              type="search"
              maxLength={100}
              className={fieldClass}
              value={customerSearch}
              onChange={(event) => onSearch(event.target.value)}
            />
          </label>
          {customerSearchPending ? (
            <p role="status">Buscando clientes…</p>
          ) : null}
          {customerSearchError ? (
            <p role="alert">Não foi possível buscar clientes.</p>
          ) : null}
          {customers.length > 0 ? (
            <ul className="grid gap-1">
              {customers.map((customer) => (
                <li key={customer.code}>
                  <button
                    type="button"
                    className="text-azul min-h-9 text-left break-words underline underline-offset-4"
                    onClick={() => onCustomer(customer)}
                  >
                    {customer.companyName} ·{" "}
                    <span className="tabular-nums">{customer.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {filters.customer ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="break-all tabular-nums">
                Cliente: {customerName ?? filters.customer}
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onCustomer()}
              >
                Remover cliente
              </Button>
            </div>
          ) : null}
        </div>
        <label className="grid min-w-0 content-start gap-1">
          <span className={labelClass}>Status</span>
          <select
            className={fieldClass}
            ref={statusRef}
            value={filters.status ?? ""}
            onChange={(event) => applyWith({ status: event.target.value })}
          >
            <option value="">Todos os status</option>
            {orderStatusSchema.options.map((value) => (
              <option key={value} value={value}>
                {orderStatusPresentation[value].label}
              </option>
            ))}
          </select>
        </label>
        {canFilterSeller ? (
          <label className="grid min-w-0 content-start gap-1">
            <span className={labelClass}>Vendedor</span>
            <input
              type="text"
              className={fieldClass}
              list={sellerListId}
              maxLength={100}
              value={seller.text}
              onChange={(event) =>
                setSeller({ ...seller, text: event.target.value })
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (seller.text.trim() !== appliedSeller)
                    applyWith({ seller: seller.text });
                }
              }}
            />
            <datalist id={sellerListId}>
              {sellers.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setSeller({ ...seller, text: "" });
            onClear();
          }}
        >
          Limpar filtros
        </Button>
      </div>
    </form>
  );
}
