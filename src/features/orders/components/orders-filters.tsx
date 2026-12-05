import { useId, useState, type Ref } from "react";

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
  onApply: (filters: OrderListFilters) => void;
  onClear: () => void;
};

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
  const applied = {
    status: filters.status ?? "",
    seller: filters.seller ?? "",
  };
  const [draft, setDraft] = useState({
    appliedSearch,
    base: applied,
    ...applied,
  });
  // Follow the URL while keeping the focused control mounted. A field the
  // user changed and has not applied keeps its value when another control
  // (customer, page) changes the URL; untouched fields follow the URL, so
  // back and forward still restore it.
  if (draft.appliedSearch !== appliedSearch)
    setDraft({
      appliedSearch,
      base: applied,
      status:
        draft.status === draft.base.status ? applied.status : draft.status,
      seller:
        draft.seller === draft.base.seller ? applied.seller : draft.seller,
    });

  return (
    <form
      className="border-line bg-surface-raised grid min-w-0 gap-4 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const nextStatus = orderStatusSchema.safeParse(draft.status).data;
        const sellerCode = draft.seller.trim();
        onApply({
          ...(filters.customer ? { customer: filters.customer } : {}),
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(canFilterSeller && sellerCode ? { seller: sellerCode } : {}),
          page: 1,
        });
      }}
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
            value={draft.status}
            onChange={(event) =>
              setDraft({ ...draft, status: event.target.value })
            }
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
              value={draft.seller}
              onChange={(event) =>
                setDraft({ ...draft, seller: event.target.value })
              }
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
        <Button type="submit" variant="secondary" size="sm">
          Aplicar filtros
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setDraft({ ...draft, status: "", seller: "" });
            onClear();
          }}
        >
          Limpar filtros
        </Button>
      </div>
    </form>
  );
}
