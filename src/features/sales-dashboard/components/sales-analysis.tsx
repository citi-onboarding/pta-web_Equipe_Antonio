import { useState } from "react";

import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";

import { formatWeeklyChange } from "../lib/weekly-change";
import { weekRangeLabel } from "../lib/week-label";
import type { WeeklyRevenue } from "../types/sales-dashboard";

type SalesRow = {
  name: string;
  totalCents: number;
  previousTotalCents: number;
};

const ALL = "";

/** Rows shown in the card; the window shows them all. */
const CARD_ROWS = 5;

const filterLabelClass = "font-display text-ink-muted text-sm font-semibold";
const selectClass =
  "bg-surface text-ink border-line-forte rounded-md border px-3 py-2";

function sellerRows(revenue: WeeklyRevenue): SalesRow[] {
  return revenue.bySeller.map((row) => ({
    name: row.seller,
    totalCents: row.totalCents,
    previousTotalCents: row.previousTotalCents,
  }));
}

function stateRows(revenue: WeeklyRevenue): SalesRow[] {
  return revenue.byState.map((row) => ({
    name: row.state,
    totalCents: row.totalCents,
    previousTotalCents: row.previousTotalCents,
  }));
}

/** Up in green, down in amber: the sign in the text says the same. */
function changeTone(totalCents: number, previousTotalCents: number) {
  if (totalCents > previousTotalCents) return "text-ok";
  if (totalCents < previousTotalCents) return "text-warn";
  return "text-ink-muted";
}

function widthOf(cents: number, scale: number) {
  return `${(Math.max(0, cents) / scale) * 100}%`;
}

/**
 * Rows in the returned order: the fill is the week's total and the dashed
 * outline the previous week's, both on the scale of the largest amount.
 */
function SalesList({
  label,
  rows,
  highlighted,
  cut = false,
}: {
  label: string;
  rows: SalesRow[];
  highlighted?: string;
  /** More rows wait in the window: the last one fades out. */
  cut?: boolean;
}) {
  if (rows.length === 0) return <p>Sem faturamento nesta semana.</p>;
  const scale = Math.max(
    1,
    ...rows.flatMap((row) => [row.totalCents, row.previousTotalCents]),
  );
  return (
    <ul
      aria-label={label}
      className={`flex flex-col gap-3 ${cut ? "ui-fade-cut" : ""}`}
    >
      {rows.map((row) => {
        const change = formatWeeklyChange(
          row.totalCents,
          row.previousTotalCents,
        );
        const marked = row.name === highlighted;
        return (
          <li
            key={row.name}
            className={`flex flex-col gap-1 rounded-md ${marked ? "bg-azul-bg ring-azul/60 p-2 ring-1" : ""}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="min-w-0 font-semibold break-words">
                {row.name}
              </span>
              <span className="flex gap-3 tabular-nums">
                <span className="font-semibold">
                  {formatCents(row.totalCents)}
                </span>
                {change ? (
                  <span
                    className={changeTone(
                      row.totalCents,
                      row.previousTotalCents,
                    )}
                  >
                    {change}
                  </span>
                ) : null}
              </span>
            </div>
            <div aria-hidden="true" className="relative h-2">
              <span
                className="ui-sales-previous"
                style={{ width: widthOf(row.previousTotalCents, scale) }}
              />
              <span
                className="bg-barra-venda absolute inset-y-0 left-0 rounded-sm"
                style={{ width: widthOf(row.totalCents, scale) }}
              />
            </div>
            {marked ? (
              <span className="text-azul text-xs font-semibold">
                em destaque
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function AnalysisHeader({
  revenue,
  weekStart,
}: {
  revenue: WeeklyRevenue;
  weekStart: CivilDate;
}) {
  const change = formatWeeklyChange(
    revenue.totalCents,
    revenue.previousTotalCents,
  );
  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-figure font-bold tabular-nums">
          {formatCents(revenue.totalCents)}
        </span>
        {change ? (
          <span
            className={`font-semibold tabular-nums ${changeTone(
              revenue.totalCents,
              revenue.previousTotalCents,
            )}`}
          >
            {change}
          </span>
        ) : null}
      </p>
      <p className="text-ink-muted text-sm">
        Todos os vendedores · todos os estados
      </p>
      <p className="text-ink-muted text-sm">
        {`Semana de ${weekRangeLabel(weekStart)} · contorno = semana anterior`}
      </p>
    </div>
  );
}

/** The card: the week's header and the start of `Por vendedor`. */
export function SalesAnalysisSummary({
  revenue,
  weekStart,
}: {
  revenue: WeeklyRevenue;
  weekStart: CivilDate;
}) {
  const sellers = sellerRows(revenue);
  return (
    <div className="flex flex-col gap-4">
      <AnalysisHeader revenue={revenue} weekStart={weekStart} />
      <div className="flex flex-col gap-3">
        <h4 className="font-display text-ink text-base font-bold">
          Por vendedor
        </h4>
        <SalesList
          label="Por vendedor"
          rows={sellers.slice(0, CARD_ROWS)}
          cut={sellers.length > CARD_ROWS}
        />
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  allLabel: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className={filterLabelClass}>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClass}
      >
        <option value={ALL}>{allLabel}</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

const sorted = (names: string[]) =>
  [...new Set(names)].sort((a, b) => a.localeCompare(b, "pt-BR"));

/**
 * The window: both cuts in full. The API returns sellers and states apart,
 * so a filter only marks its row and never recomputes the other cut.
 */
export function SalesAnalysisDetails({
  revenue,
  weekStart,
}: {
  revenue: WeeklyRevenue;
  weekStart: CivilDate;
}) {
  const [seller, setSeller] = useState(ALL);
  const [state, setState] = useState(ALL);
  const sellers = sellerRows(revenue);
  const states = stateRows(revenue);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 md:self-center">
        <FilterSelect
          label="Vendedor"
          allLabel="Todos os vendedores"
          options={sorted(sellers.map((row) => row.name))}
          value={seller}
          onChange={setSeller}
        />
        <FilterSelect
          label="Estado"
          allLabel="Todos os estados"
          options={sorted(states.map((row) => row.name))}
          value={state}
          onChange={setState}
        />
      </div>
      <AnalysisHeader revenue={revenue} weekStart={weekStart} />
      <p className="text-ink-muted text-sm">
        Vendedor e estado são cortes separados: escolher um destaca a linha
        dele, sem cruzar os dois.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h3 className="font-display text-ink text-lg font-bold">
            Por vendedor
          </h3>
          <SalesList
            label="Por vendedor"
            rows={sellers}
            highlighted={seller || undefined}
          />
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="font-display text-ink text-lg font-bold">
            Por estado
          </h3>
          <SalesList
            label="Por estado"
            rows={states}
            highlighted={state || undefined}
          />
        </section>
      </div>
    </div>
  );
}
