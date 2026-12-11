import { useLayoutEffect, useRef } from "react";
import type { KeyboardEvent } from "react";

import { formatCivilDayMonth } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";

import { bandOnChart, bandPosition } from "../lib/normal-band";
import type { BandPosition, NormalBand } from "../lib/normal-band";
import { formatCompactCents, weekRangeLabel } from "../lib/week-label";
import type { WeekSlot } from "../lib/week-series";
import type { WeeklyChart as WeeklyChartData } from "../queries/use-weekly-chart";
import { ErrorState, LoadingState, NoDataState } from "./data-states";

const positionNames: Record<BandPosition, string> = {
  below: "abaixo da faixa normal",
  within: "na faixa normal",
  above: "acima da faixa normal",
};

const barColors: Record<BandPosition, string> = {
  below: "bg-barra-abaixo",
  within: "bg-barra-faixa",
  above: "bg-barra-acima",
};

/** Room over the tallest bar for the selected week's amount. */
const HEADROOM = 1.2;

function percentOf(cents: number, scale: number) {
  return `${(Math.max(0, cents) / scale) * 100}%`;
}

function BandSlice({ band, scale }: { band: NormalBand; scale: number }) {
  const { bottom, height } = bandOnChart(band, scale);
  return (
    <span
      aria-hidden="true"
      className="ui-week-band"
      style={{ bottom: `${bottom * 100}%`, height: `${height * 100}%` }}
    />
  );
}

function Legend({ band }: { band?: NormalBand }) {
  const entries = [
    ...(band
      ? [
          { label: "Abaixo da faixa", color: "bg-barra-abaixo" },
          { label: "Na faixa normal", color: "bg-barra-faixa" },
          { label: "Acima da faixa", color: "bg-barra-acima" },
        ]
      : []),
    { label: "Semana escolhida", color: "bg-barra-escolhida" },
  ];
  return (
    <ul className="text-ink-muted flex flex-wrap gap-x-4 gap-y-2 text-sm">
      {entries.map(({ label, color }) => (
        <li key={label} className="flex items-center gap-2">
          <span aria-hidden="true" className={`size-3 rounded-sm ${color}`} />
          {label}
        </li>
      ))}
    </ul>
  );
}

function Bars({
  slots,
  band,
  selectedWeek,
  onSelect,
}: {
  slots: WeekSlot[];
  band?: NormalBand;
  selectedWeek?: CivilDate;
  onSelect: (week: CivilDate) => void;
}) {
  const scrollArea = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<CivilDate, HTMLButtonElement>());
  const drawn = slots.filter(
    (slot): slot is { start: CivilDate; totalCents: number } =>
      slot.totalCents !== null,
  );
  const scale =
    Math.max(1, band?.highCents ?? 0, ...drawn.map((slot) => slot.totalCents)) *
    HEADROOM;
  const tabStop = drawn.some((slot) => slot.start === selectedWeek)
    ? selectedWeek
    : drawn.at(-1)?.start;

  // The newest week is on the right: a narrow screen starts there, once per
  // window, so choosing an older week keeps it in view.
  const windowEnd = slots.at(-1)?.start;
  useLayoutEffect(() => {
    const area = scrollArea.current;
    if (area) area.scrollLeft = area.scrollWidth;
  }, [windowEnd]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = drawn.length - 1;
    const target = {
      ArrowLeft: Math.max(0, index - 1),
      ArrowRight: Math.min(last, index + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons.current.get(drawn[target].start)?.focus();
  }

  return (
    <div ref={scrollArea} className="min-w-0 overflow-x-auto pb-2">
      <div
        role="group"
        aria-label="Semanas do gráfico"
        className="grid"
        style={{
          gridTemplateColumns: `repeat(${slots.length}, minmax(calc(var(--spacing) * 12), 1fr))`,
        }}
      >
        {slots.map((slot) => {
          const label = formatCivilDayMonth(slot.start);
          if (slot.totalCents === null) {
            return (
              <div key={slot.start} className="flex flex-col items-center">
                <div className="ui-week-plot w-full">
                  {band ? <BandSlice band={band} scale={scale} /> : null}
                  <span className="text-ink-muted absolute inset-x-0 bottom-0 text-center text-xs">
                    sem dados
                  </span>
                </div>
                <span className="text-ink-muted py-1 text-xs tabular-nums">
                  {label}
                </span>
              </div>
            );
          }
          const totalCents = slot.totalCents;
          const index = drawn.findIndex((week) => week.start === slot.start);
          const position = band ? bandPosition(band, totalCents) : undefined;
          const selected = slot.start === selectedWeek;
          const color = selected
            ? "bg-barra-escolhida ui-week-bar-glow"
            : `${barColors[position ?? "within"]} ${position === "above" ? "ui-week-bar-glow" : ""}`;
          return (
            <button
              key={slot.start}
              ref={(element) => {
                if (element) buttons.current.set(slot.start, element);
                else buttons.current.delete(slot.start);
              }}
              type="button"
              aria-label={`Semana de ${weekRangeLabel(slot.start)}, ${formatCents(totalCents)}${
                position ? `, ${positionNames[position]}` : ""
              }`}
              aria-pressed={selected}
              tabIndex={slot.start === tabStop ? 0 : -1}
              onClick={() => onSelect(slot.start)}
              onKeyDown={(event) => moveFocus(event, index)}
              className="group flex cursor-pointer flex-col items-center rounded-sm focus-visible:-outline-offset-2!"
            >
              <span className="ui-week-plot block w-full">
                {band ? <BandSlice band={band} scale={scale} /> : null}
                <span
                  className={`absolute inset-x-1 bottom-0 flex items-center justify-center rounded-t-md ${color}`}
                  style={{ height: percentOf(totalCents, scale) }}
                >
                  {selected ? (
                    <svg
                      aria-hidden="true"
                      width="11"
                      height="20"
                      viewBox="31 13 21 38"
                      className="fill-barra-raio"
                    >
                      <path d="M44 13L31 34H39L34 51L52 28H43L49 13Z" />
                    </svg>
                  ) : null}
                </span>
                {selected ? (
                  // Drawn by CSS from data-amount: the full amount is already
                  // in the bar's name, and a short copy in the button's text
                  // would no longer match it.
                  <span
                    aria-hidden="true"
                    data-amount={formatCompactCents(totalCents)}
                    className="ui-week-amount text-ink absolute inset-x-0 pb-1 text-center text-xs font-bold whitespace-nowrap tabular-nums"
                    style={{ bottom: percentOf(totalCents, scale) }}
                  />
                ) : null}
              </span>
              <span
                className={`py-1 text-xs tabular-nums ${selected ? "text-ink font-bold" : "text-ink-muted"}`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** `Faturamento semana a semana`: thirteen weeks, the band and the arrows. */
export function WeeklyChart({
  chart,
  selectedWeek,
  onSelect,
  canGoNewer,
  onOlder,
  onNewer,
}: {
  chart: WeeklyChartData;
  selectedWeek?: CivilDate;
  onSelect: (week: CivilDate) => void;
  canGoNewer: boolean;
  onOlder: () => void;
  onNewer: () => void;
}) {
  const ready = chart.status === "ready" ? chart : undefined;
  const arrows = (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        variant="secondary"
        size="sm"
        disabled={!ready?.canGoOlder}
        onClick={onOlder}
      >
        <Icon name="arrow-left" />
        Semanas anteriores
      </Button>
      <Button
        variant="secondary"
        size="sm"
        disabled={!canGoNewer}
        onClick={onNewer}
      >
        Semanas seguintes
        <Icon name="arrow-right" />
      </Button>
    </div>
  );

  return (
    <Card
      title="Faturamento semana a semana"
      action={
        ready ? (
          <p className="text-ink-muted text-sm">
            Toque numa semana para ver os detalhes dela
          </p>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        {chart.status === "loading" ? <LoadingState /> : null}
        {chart.status === "failed" ? (
          <ErrorState
            onRetry={chart.retry}
            message="Não foi possível carregar o faturamento das semanas."
            retryLabel="Tentar de novo"
          />
        ) : null}
        {chart.status === "no-data" ? (
          <NoDataState message="Sem dados para estas semanas" />
        ) : null}
        {ready ? (
          <>
            {ready.someFailed ? (
              <ErrorState
                onRetry={ready.retry}
                message="Algumas semanas não carregaram."
                retryLabel="Tentar de novo"
              />
            ) : null}
            <Bars
              slots={ready.slots}
              band={ready.band}
              selectedWeek={selectedWeek}
              onSelect={onSelect}
            />
            <Legend band={ready.band} />
            {ready.band ? (
              <p className="text-ink-muted text-sm">
                {`Faixa normal: metade central das 12 semanas anteriores, de ${formatCents(
                  ready.band.lowCents,
                )} a ${formatCents(ready.band.highCents)}`}
              </p>
            ) : null}
          </>
        ) : null}
        {arrows}
      </div>
    </Card>
  );
}
