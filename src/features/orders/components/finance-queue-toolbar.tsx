import { filterControl } from "@/shared/ui/filter-panel";

import {
  queueFilterOptions,
  queueSortOptions,
  type QueueFilter,
  type QueueSort,
} from "../lib/finance-queue-view";

/** One row: situation pills, search, sort and the live count. */
export function FinanceQueueToolbar({
  filter,
  sort,
  search,
  counts,
  shown,
  total,
  onFilterChange,
  onClear,
  onSortChange,
  onSearchChange,
}: {
  filter: QueueFilter;
  sort: QueueSort;
  search: string;
  counts: Record<QueueFilter, number>;
  shown: number;
  total: number;
  onFilterChange: (value: QueueFilter) => void;
  onClear: () => void;
  onSortChange: (value: QueueSort) => void;
  onSearchChange: (value: string) => void;
}) {
  const dirty = filter !== "all" || search.trim() !== "";
  return (
    <form
      aria-label="Filtros da fila do financeiro"
      className="fq-toolbar"
      onSubmit={(event) => event.preventDefault()}
    >
      <div role="group" aria-label="Situação" className="risk-band-group">
        {queueFilterOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            className="risk-band-pill ui-interactive"
            onClick={() => onFilterChange(option.value)}
          >
            {option.label}
            <span className="fq-pill-count tabular-nums">
              {counts[option.value]}
            </span>
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Buscar cliente, código ou vendedor"
        className={`${filterControl} fq-search`}
        value={search}
        placeholder="Buscar cliente…"
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <div role="group" aria-label="Ordenar por" className="risk-band-group">
        {queueSortOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={sort === option.value}
            className="risk-band-pill ui-interactive"
            onClick={() => onSortChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="fq-toolbar-foot">
        <p
          role="status"
          aria-live="polite"
          className="text-ink-muted text-caption tabular-nums"
        >
          {shown === total
            ? `Mostrando todos os ${total} ${total === 1 ? "pedido" : "pedidos"}`
            : `Mostrando ${shown} de ${total} ${total === 1 ? "pedido" : "pedidos"}`}
        </p>
        {dirty ? (
          <button
            type="button"
            className="fq-clear ui-interactive"
            onClick={onClear}
          >
            Limpar filtros
          </button>
        ) : null}
      </div>
    </form>
  );
}
