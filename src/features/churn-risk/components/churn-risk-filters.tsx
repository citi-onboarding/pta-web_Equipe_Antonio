import {
  FilterField,
  filterControl,
  FilterPanel,
} from "@/shared/ui/filter-panel";

import type { RiskSort } from "../lib/risk-sort";
import type { ChurnRiskCustomer } from "../types/churn-risk";

export type RiskBandFilter = "all" | "high" | "medium";

const bandOptions: readonly { value: RiskBandFilter; label: string }[] = [
  { value: "all", label: "Todas as faixas" },
  { value: "high", label: "Risco alto" },
  { value: "medium", label: "Risco médio" },
];

const sortOptions: readonly { value: RiskSort; label: string }[] = [
  { value: "risk", label: "Risco" },
  { value: "value", label: "Valor" },
  { value: "days", label: "Dias sem comprar" },
];

export function ChurnRiskFilters({
  customers,
  role,
  seller,
  band,
  sort,
  counts,
  portfolioCount,
  contactedCount,
  onSellerChange,
  onBandChange,
  onSortChange,
}: {
  customers: readonly ChurnRiskCustomer[];
  role: "MANAGER" | "SELLER";
  seller: string;
  band: RiskBandFilter;
  sort: RiskSort;
  counts: { high: number; medium: number };
  portfolioCount: number;
  contactedCount: number;
  onSellerChange: (value: string) => void;
  onBandChange: (value: RiskBandFilter) => void;
  onSortChange: (value: RiskSort) => void;
}) {
  const sellers = [
    ...new Set(
      customers
        .map((customer) => customer.seller)
        .filter((name) => name.trim() !== ""),
    ),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));

  return (
    <FilterPanel label="Filtros de clientes em risco">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid min-w-0 content-start gap-2">
            <span className="font-display text-ink-muted text-caption font-semibold">
              Faixa
            </span>
            <div role="group" aria-label="Faixa" className="risk-band-group">
              {bandOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={band === option.value}
                  className="risk-band-pill ui-interactive"
                  onClick={() => onBandChange(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid min-w-0 content-start gap-2">
            <span className="font-display text-ink-muted text-caption font-semibold">
              Ordenar por
              <span className="text-ink-muted ml-2 font-normal">
                (só muda a ordem, não filtra)
              </span>
            </span>
            <div
              role="group"
              aria-label="Ordenar por"
              className="risk-band-group"
            >
              {sortOptions.map((option) => (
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
          </div>
          {role === "MANAGER" ? (
            <div className="min-w-56">
              <FilterField label="Vendedor">
                <select
                  className={filterControl}
                  value={seller}
                  onChange={(event) => onSellerChange(event.target.value)}
                >
                  <option value="">Todas as carteiras</option>
                  {sellers.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </FilterField>
            </div>
          ) : null}
        </div>
        <div className="text-ink-muted text-caption flex flex-col gap-1 tabular-nums sm:text-right">
          <p className="font-display text-ink text-sm font-semibold">
            {counts.high} alto · {counts.medium} médio
          </p>
          <p>
            {portfolioCount} {portfolioCount === 1 ? "cliente" : "clientes"} ·{" "}
            {contactedCount} com contato
          </p>
        </div>
      </div>
    </FilterPanel>
  );
}
