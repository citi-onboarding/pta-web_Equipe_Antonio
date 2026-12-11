import { formatYearMonth } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";

import { formatWeeklyChange } from "../lib/weekly-change";
import type { MonthDetail as MonthDetailData } from "../types/sales-dashboard";

type BreakdownRow = { name: string; totalCents: number };

function MonthBreakdown({
  title,
  rows,
}: {
  title: string;
  rows: BreakdownRow[] | null;
}) {
  const maxCents =
    rows?.reduce((max, row) => Math.max(max, row.totalCents), 0) ?? 0;
  const positiveTotal =
    rows?.reduce((sum, row) => sum + Math.max(row.totalCents, 0), 0) ?? 0;

  return (
    <Card title={title} headingLevel={3} className="min-w-0 self-start">
      {rows === null ? (
        <div className="flex items-start gap-3">
          <span className="bg-surface-alt text-ink-muted grid size-9 shrink-0 place-items-center rounded-full">
            <Icon name="chart" size={18} />
          </span>
          <p className="text-ink-muted">
            Categoria disponível só até set/2026: os itens dos pedidos do ERP
            ainda não são copiados
          </p>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">Sem faturamento neste mês.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ name, totalCents }, index) => {
            const widthPercent =
              (Math.max(totalCents, 0) / (maxCents || 1)) * 100;
            const leader = index === 0 && totalCents > 0;
            const share =
              positiveTotal > 0 && totalCents > 0
                ? `${Math.round((totalCents / positiveTotal) * 100)}%`
                : null;
            return (
              <li key={`${name}-${index}`} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 wrap-anywhere">{name}</span>
                  <span className="flex items-baseline gap-2 tabular-nums">
                    <span className="font-bold">{formatCents(totalCents)}</span>
                    {share ? (
                      <span className="text-ink-muted w-9 text-right text-xs">
                        {share}
                      </span>
                    ) : null}
                  </span>
                </div>
                <div
                  className="bg-surface-alt h-1.5 overflow-hidden rounded-full"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full ${leader ? "bg-barra-acima ui-week-bar-glow" : "bg-barra-faixa"}`}
                    style={{ width: `${widthPercent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function MonthSummary({
  detail,
  partial,
  previousYearCents,
}: {
  detail: MonthDetailData;
  partial: boolean;
  previousYearCents: number | null;
}) {
  const change =
    !partial && previousYearCents !== null
      ? formatWeeklyChange(detail.totalCents, previousYearCents)
      : undefined;
  const tone = !change
    ? undefined
    : change.startsWith("+")
      ? "ok"
      : change.startsWith("\u2212")
        ? "warn"
        : "neutral";
  return (
    <section
      aria-labelledby={`month-summary-${detail.month}`}
      className="border-line bg-surface-raised shadow-card flex min-w-0 flex-col items-start gap-2 rounded-lg border p-4 tabular-nums sm:p-6"
    >
      <h3
        id={`month-summary-${detail.month}`}
        className="text-ink-muted text-sm font-medium"
      >
        {formatYearMonth(detail.month)}:{" "}
        <span className="font-display text-ink text-figure ui-figure-glow block font-bold">
          {formatCents(detail.totalCents)}
        </span>
      </h3>
      <div className="flex flex-wrap items-center gap-2">
        {partial ? <StatusChip tone="neutral" label="parcial" /> : null}
        {change && tone ? (
          <StatusChip tone={tone} label={`${change} vs. ano anterior`} />
        ) : null}
      </div>
      {previousYearCents !== null ? (
        <p className="text-ink-muted text-sm">
          Mesmo mês do ano anterior: {formatCents(previousYearCents)}
        </p>
      ) : null}
    </section>
  );
}

export function MonthDetail({
  detail,
  partial,
  previousYearCents,
}: {
  detail: MonthDetailData;
  partial: boolean;
  previousYearCents: number | null;
}) {
  return (
    <div className="flex flex-col gap-4">
      <MonthSummary
        detail={detail}
        partial={partial}
        previousYearCents={previousYearCents}
      />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <MonthBreakdown
          title="Por vendedor"
          rows={detail.bySeller.map(({ seller, totalCents }) => ({
            name: seller,
            totalCents,
          }))}
        />
        <MonthBreakdown
          title="Por categoria de produto"
          rows={
            detail.byCategory?.map(({ category, totalCents }) => ({
              name: category,
              totalCents,
            })) ?? null
          }
        />
      </div>
    </div>
  );
}
