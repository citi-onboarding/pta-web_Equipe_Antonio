import { useId, useState } from "react";
import { Link } from "react-router-dom";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";
import { FilterField, filterControl } from "@/shared/ui/filter-panel";
import { Icon } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";

import {
  SERIOUS_DELAY_DAYS,
  daysLabel,
  delayTone,
  filterOverdue,
  oldestDueOn,
  overdueSortLabels,
  receivablesLabel,
  sortOverdue,
} from "../lib/overdue-summary";
import type { OverdueSort } from "../lib/overdue-summary";
import type { OverdueCustomer } from "../types/sales-dashboard";

/** Customers per page of the list. */
export const OVERDUE_PAGE_SIZE = 10;
/** From this many customers on, the list offers a search. */
export const OVERDUE_SEARCH_FROM = 6;

function overdueRecordPath(customer: OverdueCustomer) {
  return `/clientes/${encodeURIComponent(customer.customerCode)}/historico`;
}

const columns: DataTableColumn<OverdueCustomer>[] = [
  {
    header: "Cliente",
    cell: (customer) => (
      <div className="flex min-w-0 flex-col items-start gap-1">
        {/* The whole card opens the record; this link is its keyboard way. */}
        <Link
          to={overdueRecordPath(customer)}
          state={{ from: "overdue" }}
          aria-label={`Ver ficha de ${customer.companyName}`}
          className="text-ink hover:text-azul"
        >
          {customer.companyName}
        </Link>
        <span className="text-ink-muted text-caption font-sans font-normal">
          {customer.customerCode}
        </span>
      </div>
    ),
  },
  {
    header: "Maior atraso",
    cell: (customer) => {
      const since = oldestDueOn(customer);
      return (
        <div className="flex flex-col items-start gap-1 @3xl:items-center">
          <StatusChip
            tone={delayTone(customer.maxDaysOverdue)}
            icon="clock"
            label={daysLabel(customer.maxDaysOverdue)}
          />
          {since ? (
            <span className="text-ink-muted text-caption">
              desde {formatCivilDate(since)}
            </span>
          ) : null}
        </div>
      );
    },
  },
  {
    header: "Vencido",
    cell: (customer) => (
      <div className="flex flex-col items-start gap-1 @3xl:items-center">
        <strong className="font-display text-ink text-menu font-bold">
          {formatCents(customer.overdueCents)}
        </strong>
        <span className="text-ink-muted text-caption">
          {receivablesLabel(customer.receivables.length)}
        </span>
      </div>
    ),
  },
];

function NoMatch({ search, onClear }: { search: string; onClear: () => void }) {
  return (
    <div className="border-line bg-surface-raised flex flex-col items-start gap-3 rounded-lg border p-4 sm:p-6">
      <p>Nenhum cliente em atraso encontrado para “{search.trim()}”.</p>
      <Button variant="secondary" size="sm" onClick={onClear}>
        Limpar busca
      </Button>
    </div>
  );
}

/** The positive answer when nothing in the portfolio is overdue. */
export function NoOverdueCustomers() {
  return (
    <div className="ui-list-item border-line bg-surface-raised shadow-card flex items-start gap-4 rounded-lg border p-4 sm:p-6">
      <span
        aria-hidden="true"
        className="bg-ok-bg text-ok grid size-10 shrink-0 place-items-center rounded-full"
      >
        <Icon name="check" size={20} />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-display text-ink text-menu font-bold">
          Nenhum cliente em atraso.
        </p>
        <p className="text-ink-muted">
          Nenhum título vencido na sua carteira nesta data.
        </p>
      </div>
    </div>
  );
}

/**
 * The seller's overdue customers: most critical first by default, with a sort,
 * a search over name and code for longer lists, and pages of
 * {@link OVERDUE_PAGE_SIZE}. Everything happens on the one list the API sent.
 */
export function SellerOverdueList({
  customers,
}: {
  customers: readonly OverdueCustomer[];
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<OverdueSort>("days");
  const [page, setPage] = useState(1);

  if (customers.length === 0) return <NoOverdueCustomers />;

  const searchable = customers.length >= OVERDUE_SEARCH_FROM;
  const term = searchable ? search : "";
  const matching = sortOverdue(filterOverdue(customers, term), sort);
  const pageCount = Math.max(1, Math.ceil(matching.length / OVERDUE_PAGE_SIZE));
  // A refresh that shortens the list never leaves an empty page on screen.
  const current = Math.min(page, pageCount);
  const first = (current - 1) * OVERDUE_PAGE_SIZE;
  const rows = matching.slice(first, first + OVERDUE_PAGE_SIZE);
  const filtered = term.trim() !== "";
  const countText = filtered
    ? `${matching.length} de ${customers.length} clientes`
    : customers.length === 1
      ? "1 cliente"
      : `${customers.length} clientes`;

  return (
    <section aria-labelledby={`${id}-title`} className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id={`${id}-title`}
            className="font-display text-ink text-xl font-bold"
          >
            Clientes
          </h2>
          <p aria-live="polite" className="text-ink-muted text-sm tabular-nums">
            {countText}
            {sort === "days" && !filtered
              ? " · atraso mais antigo primeiro"
              : null}
          </p>
        </div>
        {customers.length > 1 ? (
          <form
            role="search"
            aria-label="Filtrar clientes em atraso"
            onSubmit={(event) => event.preventDefault()}
            className={`grid w-full min-w-0 gap-3 sm:w-auto ${
              searchable ? "overdue-search-columns" : ""
            }`}
          >
            {searchable ? (
              <FilterField label="Buscar cliente">
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.currentTarget.value);
                    setPage(1);
                  }}
                  placeholder="Nome ou código"
                  className={filterControl}
                />
              </FilterField>
            ) : null}
            <FilterField label="Ordenar por">
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.currentTarget.value as OverdueSort);
                  setPage(1);
                }}
                className={filterControl}
              >
                {(Object.keys(overdueSortLabels) as OverdueSort[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {overdueSortLabels[key]}
                    </option>
                  ),
                )}
              </select>
            </FilterField>
          </form>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <NoMatch
          search={search}
          onClear={() => {
            setSearch("");
            setPage(1);
          }}
        />
      ) : (
        <DataTable
          label="Clientes em atraso"
          columns={columns}
          rows={rows}
          rowKey={(customer) => customer.customerCode}
          needsAttention={(customer) =>
            customer.maxDaysOverdue > SERIOUS_DELAY_DAYS
          }
          rowLink={(customer) => ({
            to: overdueRecordPath(customer),
            state: { from: "overdue" },
          })}
        />
      )}
      {pageCount > 1 ? (
        <nav
          aria-label="Páginas dos clientes em atraso"
          className="flex flex-wrap items-center justify-center gap-3"
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            Anterior
          </Button>
          <span className="text-ink-muted text-sm tabular-nums">
            Página {current} de {pageCount}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={current >= pageCount}
            onClick={() => setPage(current + 1)}
          >
            Próxima
          </Button>
        </nav>
      ) : null}
    </section>
  );
}
