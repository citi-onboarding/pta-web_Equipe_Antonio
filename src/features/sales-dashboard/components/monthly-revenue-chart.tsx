import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { formatCivilDate, formatYearMonth } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

import type { MonthlyRevenue } from "../types/sales-dashboard";

const COLUMN_WIDTH = 32;
const PLOT_HEIGHT = 160;
const PLOT_PADDING = 8;
const BAR_WIDTH = 9;
const NO_AMOUNT = "sem dados";

type ChartMonth = MonthlyRevenue["months"][number] & {
  label: string;
  currentValue: string;
  previousValue: string;
  partial: boolean;
};

function createRevenueScale(months: MonthlyRevenue["months"]) {
  let minCents = 0;
  let maxCents = 0;
  for (const { totalCents, previousYearCents } of months) {
    minCents = Math.min(minCents, totalCents ?? 0, previousYearCents ?? 0);
    maxCents = Math.max(maxCents, totalCents ?? 0, previousYearCents ?? 0);
  }
  const range = maxCents - minCents || 1;
  return (cents: number) =>
    PLOT_PADDING +
    ((maxCents - cents) / range) * (PLOT_HEIGHT - 2 * PLOT_PADDING);
}

function MonthlyRevenueTable({ months }: { months: ChartMonth[] }) {
  return (
    <div className="sr-only">
      <table className="tabular-nums">
        <caption>Faturamento mensal por mês</caption>
        <thead>
          <tr>
            <th scope="col">Mês</th>
            <th scope="col">Faturamento</th>
            <th scope="col">Mesmo mês do ano anterior</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {months.map(
            ({ month, label, currentValue, previousValue, partial }) => (
              <tr key={month}>
                <th scope="row">{label}</th>
                <td>{currentValue}</td>
                <td>{previousValue}</td>
                <td>{partial ? "parcial" : "—"}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

export function MonthlyRevenueChart({
  revenue,
  selectedMonth,
  onSelect,
}: {
  revenue: MonthlyRevenue;
  selectedMonth?: string;
  onSelect: (month: string) => void;
}) {
  const { months, currentMonth, currentMonthPartial, coverageStart } = revenue;
  const scrollContainer = useRef<HTMLDivElement>(null);
  const monthButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const [focusedMonth, setFocusedMonth] = useState(
    selectedMonth ?? currentMonth,
  );
  const tabStop = months.some(({ month }) => month === focusedMonth)
    ? focusedMonth
    : currentMonth;
  const plotWidth = months.length * COLUMN_WIDTH;
  const yForCents = createRevenueScale(months);
  const baseline = yForCents(0);
  const pending = revenue.historyPending ?? 0;
  const labelledMonths: ChartMonth[] = months.map((month) => ({
    ...month,
    label: formatYearMonth(month.month),
    currentValue:
      month.totalCents === null ? NO_AMOUNT : formatCents(month.totalCents),
    previousValue:
      month.previousYearCents === null
        ? NO_AMOUNT
        : formatCents(month.previousYearCents),
    partial: month.month === currentMonth && currentMonthPartial,
  }));

  useLayoutEffect(() => {
    const scroller = scrollContainer.current;
    if (scroller)
      scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth;
  }, [currentMonth]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = months.length - 1;
    const targets: Record<string, number | undefined> = {
      ArrowLeft: Math.max(0, index - 1),
      ArrowRight: Math.min(last, index + 1),
      Home: 0,
      End: last,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    monthButtons.current[target]?.focus();
  }

  function selectMonth(index: number, focusButton = false) {
    const { month, totalCents } = months[index];
    if (totalCents === null) return;

    onSelect(month);
    if (focusButton) monthButtons.current[index]?.focus();
  }

  function renderBar(
    month: string,
    series: "current" | "previous",
    cents: number | null,
    x: number,
    className: string,
    dashed = false,
  ) {
    if (cents === null) return null;
    const valueY = yForCents(cents);
    return (
      <rect
        data-month={month}
        data-series={series}
        x={x}
        y={Math.min(valueY, baseline)}
        width={BAR_WIDTH}
        height={Math.abs(valueY - baseline)}
        className={className}
        strokeDasharray={dashed ? "3 2" : undefined}
      />
    );
  }

  return (
    <Card title="Faturamento mensal" className="min-w-0">
      <div className="flex flex-col gap-4">
        {pending > 0 ? (
          <p
            role="note"
            className="border-line-forte rounded-md border px-3 py-2 text-sm"
          >
            {pending === 1
              ? "1 título da planilha ficou pendente"
              : `${pending} títulos da planilha ficaram pendentes`}
            ; meses antigos podem estar abaixo do real
          </p>
        ) : null}
        <ul className="text-ink-muted flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="bg-prata-forte size-3 rounded-sm"
            />
            Faturamento do mês
          </li>
          <li className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="border-line-forte size-3 rounded-sm border"
            />
            Mesmo mês do ano anterior
          </li>
        </ul>
        {coverageStart.slice(8) !== "01" ? (
          <p className="text-ink-muted text-sm">
            Dados a partir de {formatCivilDate(coverageStart)}
          </p>
        ) : null}
        <div ref={scrollContainer} className="min-w-0 overflow-x-auto">
          <div
            style={{ minWidth: `calc(var(--spacing) * 8 * ${months.length})` }}
          >
            <svg
              role="img"
              aria-label="Faturamento mensal e comparação com o ano anterior"
              viewBox={`0 0 ${plotWidth} ${PLOT_HEIGHT}`}
              preserveAspectRatio="none"
              className="block w-full"
              height={PLOT_HEIGHT}
            >
              <line
                data-zero-baseline=""
                x1={0}
                x2={plotWidth}
                y1={baseline}
                y2={baseline}
                className="stroke-line-forte"
                vectorEffect="non-scaling-stroke"
              />
              {labelledMonths.map(
                ({ month, totalCents, previousYearCents, partial }, index) => {
                  const covered = totalCents !== null;
                  const selected = month === selectedMonth;
                  const currentFill = selected
                    ? "fill-ink"
                    : "fill-prata-forte";
                  const partialFill = selected
                    ? "fill-prata stroke-ink"
                    : "fill-prata stroke-prata-forte";
                  return (
                    <g
                      key={month}
                      className={covered ? "cursor-pointer" : undefined}
                      onClick={() => selectMonth(index, true)}
                    >
                      {renderBar(
                        month,
                        "current",
                        totalCents,
                        index * COLUMN_WIDTH + 6,
                        partial ? partialFill : currentFill,
                        partial,
                      )}
                      {renderBar(
                        month,
                        "previous",
                        previousYearCents,
                        index * COLUMN_WIDTH + 17,
                        "fill-none stroke-line-forte",
                      )}
                    </g>
                  );
                },
              )}
            </svg>
            <div
              role="group"
              aria-label="Meses do gráfico"
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))`,
              }}
            >
              {labelledMonths.map(
                (
                  { month, label, totalCents, currentValue, partial },
                  index,
                ) => (
                  <button
                    key={month}
                    ref={(button) => {
                      monthButtons.current[index] = button;
                    }}
                    type="button"
                    aria-label={`${label}${partial ? ", parcial" : ""}, ${currentValue}`}
                    aria-pressed={month === selectedMonth}
                    aria-disabled={totalCents === null ? true : undefined}
                    tabIndex={month === tabStop ? 0 : -1}
                    onFocus={(event) => {
                      setFocusedMonth(month);
                      event.currentTarget.scrollIntoView({
                        block: "nearest",
                        inline: "nearest",
                      });
                    }}
                    onKeyDown={(event) => moveFocus(event, index)}
                    onClick={() => selectMonth(index)}
                    className={`flex min-h-12 min-w-6 flex-col items-center rounded-sm py-1 text-xs focus-visible:-outline-offset-2! ${
                      month === selectedMonth
                        ? "bg-surface-alt text-ink font-semibold"
                        : "text-ink-muted"
                    }`}
                  >
                    <span>{label.slice(0, 3)}</span>{" "}
                    <span className="min-h-4 font-semibold">
                      {month.endsWith("-01") ||
                      partial ||
                      totalCents === null ||
                      totalCents === 0
                        ? month.slice(0, 4)
                        : null}
                    </span>{" "}
                    {partial ? <span>parcial</span> : null}{" "}
                    {totalCents === null || totalCents === 0 ? (
                      <span className="leading-tight">
                        {currentValue.replace("\u00a0", " ")}
                      </span>
                    ) : null}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
        <MonthlyRevenueTable months={labelledMonths} />
      </div>
    </Card>
  );
}
