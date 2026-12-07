import { formatYearMonth } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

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

  return (
    <Card title={title} className="min-w-0">
      {rows === null ? (
        <p className="text-ink-muted">
          Categoria disponível só até set/2026: os itens dos pedidos do ERP
          ainda não são copiados
        </p>
      ) : rows.length === 0 ? (
        <p className="text-ink-muted">Sem faturamento neste mês.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map(({ name, totalCents }, index) => {
            const widthPercent =
              (Math.max(totalCents, 0) / (maxCents || 1)) * 100;
            return (
              <li key={`${name}-${index}`} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 wrap-anywhere">{name}</span>
                  <span className="font-semibold tabular-nums">
                    {formatCents(totalCents)}
                  </span>
                </div>
                <div
                  className="bg-surface-alt h-2 overflow-hidden rounded-sm"
                  aria-hidden="true"
                >
                  <div
                    className="bg-prata-forte h-full rounded-sm"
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
      <Card
        className="tabular-nums"
        title={`${formatYearMonth(detail.month)}: ${formatCents(detail.totalCents)}`}
      >
        {partial ? <p className="text-ink-muted text-sm">parcial</p> : null}
        {previousYearCents !== null ? (
          <p>Mesmo mês do ano anterior: {formatCents(previousYearCents)}</p>
        ) : null}
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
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
