import { useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";

import { formatCivilDate, formatYearMonth } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";

import { formatCompactCents } from "../lib/week-label";
import { formatWeeklyChange } from "../lib/weekly-change";
import type { MonthlyRevenue } from "../types/sales-dashboard";

/** A month with data, and a month without it (kept narrow: only a marker). */
const COLUMN_WIDTH = 40;
const GAP_WIDTH = 96;
const PLOT_HEIGHT = 184;
const PLOT_TOP = 30;
const PLOT_BOTTOM = 8;
const BAR_WIDTH = 16;
const BAR_OFFSET = -12;
const GHOST_WIDTH = 8;
const GHOST_OFFSET = 6;
const TICK_COUNT = 3;
const NO_AMOUNT = "sem dados";

type Segment =
  { kind: "month"; index: number } | { kind: "gap"; from: number; to: number };

/** Months with data stay one column each; a run without data becomes one gap. */
function buildSegments(months: MonthlyRevenue["months"]): Segment[] {
  const segments: Segment[] = [];
  months.forEach(({ totalCents }, index) => {
    const last = segments.at(-1);
    if (totalCents !== null) {
      segments.push({ kind: "month", index });
    } else if (last?.kind === "gap") {
      last.to = index;
    } else {
      segments.push({ kind: "gap", from: index, to: index });
    }
  });
  return segments;
}

function gapLabel(from: string, to: string) {
  if (from === to) return `${from} · sem dados`;
  const [fromMonth, fromYear] = from.split("/");
  const [toMonth, toYear] = to.split("/");
  const range =
    fromYear === toYear ? `${fromMonth}–${toMonth}/${toYear}` : `${from}–${to}`;
  return `${range} · sem dados`;
}

type ChartMonth = MonthlyRevenue["months"][number] & {
  label: string;
  currentValue: string;
  previousValue: string;
  partial: boolean;
};

/** A round step (1, 2 or 5 times a power of ten) near `value`. */
function niceStep(value: number) {
  const power = 10 ** Math.floor(Math.log10(value));
  const fraction = value / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

function createRevenueScale(months: MonthlyRevenue["months"]) {
  let minCents = 0;
  let maxCents = 0;
  for (const { totalCents, previousYearCents } of months) {
    minCents = Math.min(minCents, totalCents ?? 0, previousYearCents ?? 0);
    maxCents = Math.max(maxCents, totalCents ?? 0, previousYearCents ?? 0);
  }
  // The top gridline is a round number just over the tallest bar.
  const step = maxCents > 0 ? niceStep(maxCents / TICK_COUNT) : 0;
  const top = step > 0 ? Math.max(maxCents, step * TICK_COUNT) : maxCents;
  const range = top - minCents || 1;
  const toY = (cents: number) =>
    PLOT_TOP + ((top - cents) / range) * (PLOT_HEIGHT - PLOT_TOP - PLOT_BOTTOM);
  const ticks =
    step > 0
      ? Array.from({ length: TICK_COUNT }, (_, index) => step * (index + 1))
      : [];
  return { toY, ticks };
}

function formatTick(cents: number) {
  const reais = cents / 100;
  const short = (value: number) =>
    new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);
  if (reais >= 1_000_000) return `R$ ${short(reais / 1_000_000)} mi`;
  if (reais >= 1_000) return `R$ ${short(reais / 1_000)} mil`;
  return `R$ ${short(reais)}`;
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
  const [showPrevious, setShowPrevious] = useState(true);
  const [hovered, setHovered] = useState<string | null>(null);
  const coveredIndexes = months.flatMap(({ totalCents }, index) =>
    totalCents === null ? [] : [index],
  );
  const tabStop = months.some(
    ({ month, totalCents }) => month === focusedMonth && totalCents !== null,
  )
    ? focusedMonth
    : months.some(
          ({ month, totalCents }) =>
            month === currentMonth && totalCents !== null,
        )
      ? currentMonth
      : months[coveredIndexes.at(-1) ?? 0]?.month;
  const hatchId = useId();
  const gradientId = `${hatchId}-grad`;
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
  const segments = buildSegments(months);
  const columnWidths = segments.map(({ kind }) =>
    kind === "gap" ? GAP_WIDTH : COLUMN_WIDTH,
  );
  const columnStarts = columnWidths.map((_, index) =>
    columnWidths.slice(0, index).reduce((sum, width) => sum + width, 0),
  );
  const plotWidth = columnWidths.reduce((sum, width) => sum + width, 0);
  const { toY: yForCents, ticks } = createRevenueScale(months);
  const baseline = yForCents(0);
  const segmentOf = (index: number) =>
    segments.findIndex((s) => s.kind === "month" && s.index === index);
  const leader = months.reduce<string | undefined>(
    (best, { month, totalCents }) => {
      if (totalCents === null || totalCents <= 0) return best;
      if (month === currentMonth && currentMonthPartial) return best;
      const bestCents = months.find(
        (entry) => entry.month === best,
      )?.totalCents;
      return bestCents === undefined ||
        bestCents === null ||
        totalCents > bestCents
        ? month
        : best;
    },
    undefined,
  );
  const pending = revenue.historyPending ?? 0;
  const closed = labelledMonths.filter(
    ({ totalCents, partial }) => totalCents !== null && !partial,
  );
  const lastTwelve = closed.slice(-12);
  const average =
    lastTwelve.length > 0
      ? Math.round(
          lastTwelve.reduce(
            (sum, { totalCents }) => sum + (totalCents ?? 0),
            0,
          ) / lastTwelve.length,
        )
      : null;
  const best = labelledMonths.find(({ month }) => month === leader);
  const firstCovered = coveredIndexes[0];

  useLayoutEffect(() => {
    const scroller = scrollContainer.current;
    if (scroller)
      scroller.scrollLeft = scroller.scrollWidth - scroller.clientWidth;
  }, [currentMonth]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const position = coveredIndexes.indexOf(index);
    const last = coveredIndexes.length - 1;
    const targets: Record<string, number | undefined> = {
      ArrowLeft: coveredIndexes[Math.max(0, position - 1)],
      ArrowRight: coveredIndexes[Math.min(last, position + 1)],
      Home: coveredIndexes[0],
      End: coveredIndexes[last],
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
    width: number,
    className: string,
    extra: { fill?: string; dashed?: boolean; order: number },
  ) {
    if (cents === null) return null;
    const valueY = yForCents(cents);
    return (
      <rect
        data-month={month}
        data-series={series}
        x={x}
        y={Math.min(valueY, baseline)}
        width={width}
        height={Math.abs(valueY - baseline)}
        rx={series === "previous" ? 2 : 3}
        fill={extra.fill}
        className={`${className} ui-month-grow`}
        style={{ "--i": extra.order } as CSSProperties}
        strokeDasharray={extra.dashed ? "3 3" : undefined}
        vectorEffect="non-scaling-stroke"
      />
    );
  }

  const selectedIndex = months.findIndex(
    ({ month }) => month === selectedMonth,
  );
  const selectedCents =
    selectedIndex >= 0 ? months[selectedIndex].totalCents : null;
  const selectedSegment = selectedIndex >= 0 ? segmentOf(selectedIndex) : -1;
  const hoverIndex = months.findIndex(({ month }) => month === hovered);
  const hoverSegment = hoverIndex >= 0 ? segmentOf(hoverIndex) : -1;
  const hoverMonth = hoverIndex >= 0 ? labelledMonths[hoverIndex] : undefined;
  const hoverChange =
    hoverMonth &&
    !hoverMonth.partial &&
    hoverMonth.totalCents !== null &&
    hoverMonth.previousYearCents !== null
      ? formatWeeklyChange(hoverMonth.totalCents, hoverMonth.previousYearCents)
      : undefined;
  const hoverPercent =
    hoverSegment >= 0
      ? ((columnStarts[hoverSegment] + columnWidths[hoverSegment] / 2) /
          plotWidth) *
        100
      : 0;

  return (
    <Card
      title="Faturamento mensal"
      className="min-w-0"
      action={
        <p className="text-ink-muted text-sm">
          Toque num mês para ver os detalhes
        </p>
      }
    >
      <div className="flex flex-col gap-4">
        {pending > 0 ? (
          <div
            role="note"
            className="bg-warn-bg border-warn flex items-start gap-2 rounded-md border-l-4 px-3 py-2 text-sm"
          >
            <span className="text-warn mt-1">
              <Icon name="warning" />
            </span>
            <span>
              {pending === 1
                ? "1 título da planilha ficou pendente"
                : `${pending} títulos da planilha ficaram pendentes`}
              ; meses antigos podem estar abaixo do real
            </span>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="border-line-forte bg-surface-alt text-ink flex items-center gap-2 rounded-full border px-3 py-1">
            <span
              aria-hidden="true"
              className="bg-barra-faixa size-2.5 rounded-t-sm"
            />
            Faturamento do mês
          </span>
          <button
            type="button"
            aria-pressed={showPrevious}
            onClick={() => setShowPrevious((value) => !value)}
            className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 transition-colors ${
              showPrevious
                ? "border-line-forte bg-surface-alt text-ink"
                : "border-line text-ink-muted hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className="border-line-forte size-2.5 rounded-t-sm border"
            />
            Mesmo mês do ano anterior
          </button>
        </div>
        {coverageStart.slice(8) !== "01" ? (
          <p className="text-ink-muted text-sm">
            Dados a partir de {formatCivilDate(coverageStart)}
          </p>
        ) : null}
        <div className="flex items-start gap-2">
          <div
            aria-hidden="true"
            className="text-ink-muted text-escala relative w-16 shrink-0 tabular-nums opacity-80"
            style={{ height: PLOT_HEIGHT }}
          >
            {ticks.map((cents) => (
              <span
                key={cents}
                className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
                style={{ top: yForCents(cents) }}
              >
                {formatTick(cents)}
              </span>
            ))}
          </div>
          <div ref={scrollContainer} className="min-w-0 flex-1 overflow-x-auto">
            <div
              className="relative"
              style={{ minWidth: plotWidth }}
              onMouseLeave={() => setHovered(null)}
            >
              <svg
                role="img"
                aria-label="Faturamento mensal e comparação com o ano anterior"
                viewBox={`0 0 ${plotWidth} ${PLOT_HEIGHT}`}
                preserveAspectRatio="none"
                className="block w-full"
                height={PLOT_HEIGHT}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0"
                      style={{
                        stopColor:
                          "color-mix(in srgb, var(--barra-faixa) 72%, white)",
                      }}
                    />
                    <stop
                      offset="1"
                      style={{ stopColor: "var(--barra-faixa)" }}
                    />
                  </linearGradient>
                  {["", "-selected"].map((suffix) => (
                    <pattern
                      key={suffix}
                      id={`${hatchId}${suffix}`}
                      patternUnits="userSpaceOnUse"
                      width="6"
                      height="6"
                      patternTransform="rotate(45)"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        strokeWidth="3"
                        className={
                          suffix
                            ? "stroke-barra-escolhida"
                            : "stroke-barra-faixa"
                        }
                      />
                    </pattern>
                  ))}
                </defs>
                {ticks.map((cents) => (
                  <line
                    key={cents}
                    x1={0}
                    x2={plotWidth}
                    y1={yForCents(cents)}
                    y2={yForCents(cents)}
                    className="stroke-line opacity-60"
                    strokeDasharray="2 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <line
                  data-zero-baseline=""
                  x1={0}
                  x2={plotWidth}
                  y1={baseline}
                  y2={baseline}
                  className="stroke-line-forte"
                  vectorEffect="non-scaling-stroke"
                />
                {segments.map((segment, position) => {
                  if (segment.kind === "gap") {
                    return (
                      <line
                        key={`gap-${segment.from}`}
                        data-gap=""
                        x1={columnStarts[position] + 6}
                        x2={columnStarts[position] + columnWidths[position] - 6}
                        y1={baseline}
                        y2={baseline}
                        className="stroke-line-forte"
                        strokeWidth={2}
                        strokeDasharray="1 6"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  }
                  const { index } = segment;
                  const { month, totalCents, previousYearCents, partial } =
                    labelledMonths[index];
                  const selected = month === selectedMonth;
                  const start = columnStarts[position];
                  const center = start + columnWidths[position] / 2;
                  const hatch = `url(#${hatchId}${selected ? "-selected" : ""})`;
                  const yearStart =
                    month.endsWith("-01") && index !== firstCovered;
                  const currentClass = partial
                    ? `ui-month-bar ${selected ? "stroke-barra-escolhida ui-month-glow" : "stroke-barra-faixa"}`
                    : selected
                      ? "ui-month-bar fill-barra-escolhida ui-month-glow"
                      : month === leader
                        ? "ui-month-bar fill-barra-acima ui-month-glow"
                        : "ui-month-bar";
                  const order = position;
                  return (
                    <g
                      key={month}
                      className="cursor-pointer"
                      onClick={() => selectMonth(index, true)}
                      onMouseEnter={() => setHovered(month)}
                    >
                      {yearStart ? (
                        <line
                          data-year-separator=""
                          x1={start}
                          x2={start}
                          y1={PLOT_TOP - 14}
                          y2={PLOT_HEIGHT}
                          className="stroke-line-forte"
                          strokeDasharray="1 4"
                          vectorEffect="non-scaling-stroke"
                        />
                      ) : null}
                      <rect
                        x={start}
                        y={0}
                        width={columnWidths[position]}
                        height={PLOT_HEIGHT}
                        className="fill-transparent"
                      />
                      {showPrevious
                        ? renderBar(
                            month,
                            "previous",
                            previousYearCents,
                            center + GHOST_OFFSET,
                            GHOST_WIDTH,
                            "fill-none stroke-line-forte",
                            { order },
                          )
                        : null}
                      {renderBar(
                        month,
                        "current",
                        totalCents,
                        center + BAR_OFFSET,
                        BAR_WIDTH,
                        currentClass,
                        {
                          order,
                          fill: partial
                            ? hatch
                            : currentClass.includes("fill-")
                              ? undefined
                              : `url(#${gradientId})`,
                          dashed: partial,
                        },
                      )}
                    </g>
                  );
                })}
              </svg>
              {selectedCents !== null && selectedSegment >= 0 ? (
                <span
                  aria-hidden="true"
                  data-amount={formatCompactCents(selectedCents)}
                  className="ui-week-amount text-ink pointer-events-none absolute -translate-x-1/2 -translate-y-full pb-1 text-xs font-bold whitespace-nowrap tabular-nums"
                  style={{
                    left: `${((columnStarts[selectedSegment] + columnWidths[selectedSegment] / 2 + BAR_OFFSET + BAR_WIDTH / 2 - 0) / plotWidth) * 100}%`,
                    top: Math.min(yForCents(selectedCents), baseline),
                  }}
                />
              ) : null}
              {hoverMonth ? (
                <div
                  aria-hidden="true"
                  data-tooltip=""
                  className="border-line-forte bg-surface-raised shadow-card pointer-events-none absolute z-10 flex min-w-36 flex-col gap-1 rounded-md border px-3 py-2 text-xs tabular-nums"
                  style={{
                    top: 4,
                    left: `${hoverPercent}%`,
                    transform:
                      hoverPercent > 60
                        ? "translateX(calc(-100% - 22px))"
                        : "translateX(22px)",
                  }}
                >
                  <span className="text-ink-muted font-semibold tracking-wide uppercase">
                    {hoverMonth.label}
                    {hoverMonth.partial ? " · parcial" : ""}
                  </span>
                  <span className="text-ink text-sm font-bold">
                    {hoverMonth.currentValue}
                  </span>
                  <span className="text-ink-muted">
                    {hoverChange
                      ? `${hoverChange} vs. ano anterior`
                      : hoverMonth.previousYearCents === null
                        ? "Sem ano anterior"
                        : `Ano anterior: ${hoverMonth.previousValue}`}
                  </span>
                </div>
              ) : null}
              <div
                role="group"
                aria-label="Meses do gráfico"
                className="grid"
                style={{
                  gridTemplateColumns: columnWidths
                    .map((width) => `minmax(0, ${width}fr)`)
                    .join(" "),
                }}
              >
                {segments.map((segment) => {
                  if (segment.kind === "gap") {
                    return (
                      <div
                        key={`gap-${segment.from}`}
                        data-gap-label=""
                        className="flex items-start justify-center px-1 pt-1"
                      >
                        <span className="border-line-forte text-ink-muted text-etiqueta rounded-full border border-dashed px-2 py-1 text-center leading-tight font-semibold">
                          {gapLabel(
                            labelledMonths[segment.from].label,
                            labelledMonths[segment.to].label,
                          )}
                        </span>
                      </div>
                    );
                  }
                  const { index } = segment;
                  const { month, label, currentValue, partial, totalCents } =
                    labelledMonths[index];
                  return (
                    <button
                      key={month}
                      ref={(button) => {
                        monthButtons.current[index] = button;
                      }}
                      type="button"
                      aria-label={`${label}${partial ? ", parcial" : ""}, ${currentValue}`}
                      aria-pressed={month === selectedMonth}
                      tabIndex={month === tabStop ? 0 : -1}
                      onFocus={(event) => {
                        setFocusedMonth(month);
                        setHovered(month);
                        event.currentTarget.scrollIntoView({
                          block: "nearest",
                          inline: "nearest",
                        });
                      }}
                      onBlur={() => setHovered(null)}
                      onMouseEnter={() => setHovered(month)}
                      onKeyDown={(event) => moveFocus(event, index)}
                      onClick={() => selectMonth(index)}
                      className={`text-escala flex min-h-12 min-w-0 cursor-pointer flex-col items-center rounded-md py-1 tracking-wide focus-visible:-outline-offset-2! ${
                        month === selectedMonth
                          ? "bg-surface-alt text-ink font-bold"
                          : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      <span className="uppercase">{label.slice(0, 3)}</span>{" "}
                      {/* The partial month shows its year too: the visible
                          "mmm aaaa parcial" must read as part of the name. */}
                      <span className="min-h-4 font-semibold">
                        {month.endsWith("-01") ||
                        index === firstCovered ||
                        partial
                          ? month.slice(0, 4)
                          : null}
                      </span>{" "}
                      {partial ? (
                        <span className="border-line-forte text-etiqueta rounded-full border px-2 leading-4">
                          parcial
                        </span>
                      ) : null}{" "}
                      {totalCents === 0 ? (
                        <span className="leading-tight">
                          {currentValue.replace("\u00a0", " ")}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        {best && average !== null ? (
          <dl className="border-line grid grid-cols-2 gap-4 border-t pt-3 text-sm tabular-nums">
            <div>
              <dt className="text-ink-muted text-xs tracking-wide uppercase">
                Melhor mês
              </dt>
              <dd>
                <span className="font-bold">{best.currentValue}</span>{" "}
                <span className="text-ink-muted">({best.label})</span>
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted text-xs tracking-wide uppercase">
                Média{" "}
                {lastTwelve.length < 12
                  ? `${lastTwelve.length} meses`
                  : "12 meses"}
              </dt>
              <dd className="font-bold">{formatCents(average)}</dd>
            </div>
          </dl>
        ) : null}
        <MonthlyRevenueTable months={labelledMonths} />
      </div>
    </Card>
  );
}
