import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

import { describeWeeklyChange } from "../lib/weekly-change";
import type { WeeklyRevenue } from "../types/sales-dashboard";

const valueClass = "text-2xl font-semibold tabular-nums";

/**
 * `Semana anterior (16/11 a 22/11)`, from the dates the API sent; both years
 * appear when the range crosses New Year (`28/12/2026 a 03/01/2027`).
 */
function previousWeekTitle({ start, end }: WeeklyRevenue["previousWeek"]) {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const format = (date: string) =>
    sameYear ? formatCivilDate(date).slice(0, 5) : formatCivilDate(date);
  return `Semana anterior (${format(start)} a ${format(end)})`;
}

export function RevenueCards({ revenue }: { revenue: WeeklyRevenue }) {
  const change = describeWeeklyChange(
    revenue.totalCents,
    revenue.previousTotalCents,
  );
  return (
    <>
      <Card title="Faturamento da semana">
        <p className={valueClass}>{formatCents(revenue.totalCents)}</p>
      </Card>
      <Card title={previousWeekTitle(revenue.previousWeek)}>
        <p className={valueClass}>{formatCents(revenue.previousTotalCents)}</p>
        <p className="mt-1 font-medium tabular-nums">
          <span aria-hidden="true">{change.text}</span>
          <span className="sr-only">{change.accessibleLabel}</span>
        </p>
      </Card>
    </>
  );
}

function BreakdownList({
  title,
  rows,
}: {
  title: string;
  rows: { name: string; totalCents: number }[];
}) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p>Sem faturamento nesta semana.</p>
      ) : (
        <ul className="divide-y divide-current/10">
          {rows.map((row) => (
            <li key={row.name} className="flex justify-between gap-4 py-2">
              <span className="min-w-0 break-words">{row.name}</span>
              <span className="font-semibold tabular-nums">
                {formatCents(row.totalCents)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Revenue by seller and by state, in the order the API returns them. */
export function RevenueBreakdowns({ revenue }: { revenue: WeeklyRevenue }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <BreakdownList
        title="Por vendedor"
        rows={revenue.bySeller.map((row) => ({
          name: row.seller,
          totalCents: row.totalCents,
        }))}
      />
      <BreakdownList
        title="Por estado"
        rows={revenue.byState.map((row) => ({
          name: row.state,
          totalCents: row.totalCents,
        }))}
      />
    </div>
  );
}
