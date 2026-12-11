import { useState } from "react";

import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { filterControl } from "@/shared/ui/filter-panel";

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
const selectClass = filterControl;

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
  caption = "Todos os vendedores · todos os estados",
}: {
  revenue: { totalCents: number; previousTotalCents: number };
  weekStart: CivilDate;
  caption?: string;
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
      <p className="text-ink-muted text-sm">{caption}</p>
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
const fromLargest = (a: SalesRow, b: SalesRow) => b.totalCents - a.totalCents;

type Amounts = Pick<SalesRow, "totalCents" | "previousTotalCents">;

/**
 * The window, filtered as on the phone. With the crossing from the server,
 * each filter narrows the other: a seller shows its states, a state shows its
 * sellers, and both together show that one pair. Without the crossing the two
 * cuts stay apart and the last choice stands alone.
 */
export function SalesAnalysisDetails({
  revenue,
  weekStart,
}: {
  revenue: WeeklyRevenue;
  weekStart: CivilDate;
}) {
  const [chosen, setChosen] = useState({ seller: ALL, state: ALL });
  const sellers = sellerRows(revenue).sort(fromLargest);
  const states = stateRows(revenue).sort(fromLargest);
  const crossing = revenue.bySellerAndState?.length
    ? revenue.bySellerAndState
    : null;

  // A name that left the reading counts as no choice.
  const seller = sellers.find((row) => row.name === chosen.seller);
  const state = states.find((row) => row.name === chosen.state);

  let shownSellers: SalesRow[] = sellers;
  let shownStates: SalesRow[] = states;
  let head: Amounts | undefined;
  if (crossing && seller && state) {
    const pair = crossing.find(
      (row) => row.seller === seller.name && row.state === state.name,
    );
    const amounts: Amounts = pair ?? { totalCents: 0, previousTotalCents: 0 };
    head = amounts;
    shownSellers = [{ name: seller.name, ...amounts }];
    shownStates = [{ name: state.name, ...amounts }];
  } else if (crossing && seller) {
    head = seller;
    shownSellers = [seller];
    shownStates = crossing
      .filter((row) => row.seller === seller.name)
      .map(({ state: name, totalCents, previousTotalCents }) => ({
        name,
        totalCents,
        previousTotalCents,
      }))
      .sort(fromLargest);
  } else if (crossing && state) {
    head = state;
    shownStates = [state];
    shownSellers = crossing
      .filter((row) => row.state === state.name)
      .map(({ seller: name, totalCents, previousTotalCents }) => ({
        name,
        totalCents,
        previousTotalCents,
      }))
      .sort(fromLargest);
  } else if (seller || state) {
    head = seller ?? state;
    shownSellers = seller ? [seller] : [];
    shownStates = state && !seller ? [state] : [];
  }
  const hasChoice = Boolean(seller || state);

  /** Offers only what still sells together with the other filter. */
  const sellerOptions = sellers
    .filter(
      ({ name }) =>
        !crossing ||
        !state ||
        crossing.some((row) => row.seller === name && row.state === state.name),
    )
    .map(({ name }) => name);
  const stateOptions = states
    .filter(
      ({ name }) =>
        !crossing ||
        !seller ||
        crossing.some(
          (row) => row.state === name && row.seller === seller.name,
        ),
    )
    .map(({ name }) => name);

  function choose(next: Partial<typeof chosen>) {
    const merged = { ...chosen, ...next };
    // Without the crossing, a new choice replaces the other filter.
    setChosen(
      crossing
        ? merged
        : next.seller
          ? { seller: next.seller, state: ALL }
          : next.state
            ? { seller: ALL, state: next.state }
            : merged,
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4 md:self-center">
        <FilterSelect
          label="Vendedor"
          allLabel="Todos os vendedores"
          options={sorted(sellerOptions)}
          value={seller?.name ?? ALL}
          onChange={(name) => choose({ seller: name })}
        />
        <FilterSelect
          label="Estado"
          allLabel="Todos os estados"
          options={sorted(stateOptions)}
          value={state?.name ?? ALL}
          onChange={(name) => choose({ state: name })}
        />
        {hasChoice ? (
          <button
            type="button"
            onClick={() => setChosen({ seller: ALL, state: ALL })}
            className="ui-interactive border-line-forte text-ink min-h-10 rounded-md border px-3.5 text-sm font-semibold"
          >
            Limpar filtro
          </button>
        ) : null}
      </div>
      <AnalysisHeader
        revenue={head ?? revenue}
        weekStart={weekStart}
        caption={
          crossing
            ? [
                seller?.name ?? "todos os vendedores",
                state?.name ?? "todos os estados",
              ].join(" · ")
            : undefined
        }
      />
      {hasChoice && !crossing ? (
        <p className="text-ink-muted text-sm">
          O portal não envia o cruzamento entre vendedor e estado.
        </p>
      ) : null}
      {sellers.length === 0 && states.length === 0 ? (
        <p>Sem faturamento nesta semana.</p>
      ) : null}
      <div className="grid gap-6 md:grid-cols-2">
        {shownSellers.length ? (
          <section className="flex flex-col gap-3">
            <h3 className="font-display text-ink text-lg font-bold">
              Por vendedor
            </h3>
            <SalesList label="Por vendedor" rows={shownSellers} />
          </section>
        ) : null}
        {shownStates.length ? (
          <section className="flex flex-col gap-3">
            <h3 className="font-display text-ink text-lg font-bold">
              Por estado
            </h3>
            <SalesList label="Por estado" rows={shownStates} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
