import type { ChurnRiskCustomer } from "../types/churn-risk";

export type RiskBandFilter = "all" | "high" | "medium";

export function ChurnRiskFilters({
  customers,
  seller,
  band,
  onSellerChange,
  onBandChange,
}: {
  customers: ChurnRiskCustomer[];
  seller: string;
  band: RiskBandFilter;
  onSellerChange: (value: string) => void;
  onBandChange: (value: RiskBandFilter) => void;
}) {
  const sellers = [
    ...new Set(customers.map((customer) => customer.seller)),
  ].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return (
    <div className="flex flex-wrap gap-4">
      <label className="flex min-w-48 flex-col gap-1">
        <span className="font-display text-ink-muted text-sm font-semibold">
          Vendedor
        </span>
        <select
          className="bg-surface text-ink border-line-forte rounded-md border px-3 py-2"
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
      </label>
      <label className="flex min-w-40 flex-col gap-1">
        <span className="font-display text-ink-muted text-sm font-semibold">
          Faixa
        </span>
        <select
          className="bg-surface text-ink border-line-forte rounded-md border px-3 py-2"
          value={band}
          onChange={(event) =>
            onBandChange(event.target.value as RiskBandFilter)
          }
        >
          <option value="all">Todas as faixas</option>
          <option value="high">Alto</option>
          <option value="medium">Médio</option>
        </select>
      </label>
    </div>
  );
}
