import type { BandPosition } from "@/features/sales-dashboard/lib/normal-band";
import { weekRangeLabel } from "@/features/sales-dashboard/lib/week-label";
import { formatWeeklyChange } from "@/features/sales-dashboard/lib/weekly-change";
import type {
  OverdueCustomers,
  WeeklyRevenue,
} from "@/features/sales-dashboard/types/sales-dashboard";
import type { CivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";

const bandWords: Record<BandPosition, string> = {
  below: "abaixo do normal",
  within: "dentro do normal",
  above: "acima do normal",
};

export type WeeklySummaryFigures = {
  /** The selected week and its answer, when it loaded. */
  week?: { start: CivilDate; revenue: WeeklyRevenue; band?: BandPosition };
  overdue?: OverdueCustomers;
  /** The number of weekly matters, when every source loaded. */
  matterCount?: number;
};

function weekLine({
  start,
  revenue,
  band,
}: NonNullable<WeeklySummaryFigures["week"]>) {
  const change = formatWeeklyChange(
    revenue.totalCents,
    revenue.previousTotalCents,
  );
  let line = `Semana de ${weekRangeLabel(start)}: faturamento de ${formatCents(
    revenue.totalCents,
  )}`;
  if (change) line += ` (${change} sobre a semana anterior)`;
  if (band) line += `, ${bandWords[band]}`;
  line += ".";
  // The highest total leads; a tie keeps the API's order.
  const leader = revenue.bySeller.reduce<
    WeeklyRevenue["bySeller"][number] | undefined
  >(
    (best, row) => (!best || row.totalCents > best.totalCents ? row : best),
    undefined,
  );
  if (leader)
    line += ` ${leader.seller} liderou com ${formatCents(leader.totalCents)}.`;
  return line;
}

function overdueLine(overdue: OverdueCustomers) {
  const count = overdue.customers.length;
  if (count === 0) return "Hoje: nenhum cliente com títulos vencidos.";
  const total = overdue.customers.reduce(
    (sum, customer) => sum + customer.overdueCents,
    0,
  );
  return `Hoje: ${count === 1 ? "1 cliente" : `${count} clientes`} com títulos vencidos (${formatCents(total)}).`;
}

function mattersLine(count: number) {
  if (count === 0) return "Nenhum assunto na pauta desta semana.";
  return count === 1
    ? "1 assunto na pauta desta semana."
    : `${count} assuntos na pauta desta semana.`;
}

/**
 * The `Resumo da semana` text, one line per block, built only from figures
 * already on the page; a block that did not load leaves its line out.
 */
export function weeklySummaryText(figures: WeeklySummaryFigures): string {
  return [
    figures.week ? weekLine(figures.week) : undefined,
    figures.overdue ? overdueLine(figures.overdue) : undefined,
    figures.matterCount === undefined
      ? undefined
      : mattersLine(figures.matterCount),
  ]
    .filter((line): line is string => line !== undefined)
    .join("\n");
}
