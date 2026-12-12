import { formatCents } from "@/shared/lib/currency";
import { Icon } from "@/shared/ui/icon";
import type { IconName } from "@/shared/ui/icon";

import {
  daysLabel,
  overdueOverview,
  receivablesLabel,
} from "../lib/overdue-summary";
import type { OverdueCustomer } from "../types/sales-dashboard";

type Figure = {
  label: string;
  icon: IconName;
  value: string;
  detail: string;
  /** The colour of the figure. */
  tone: string;
};

/** Total overdue, customers and the longest delay, for the whole portfolio. */
export function OverdueSummaryCards({
  customers,
}: {
  customers: readonly OverdueCustomer[];
}) {
  const overview = overdueOverview(customers);
  if (!overview.oldest) return null;
  const figures: Figure[] = [
    {
      label: "Total vencido",
      icon: "banknote",
      value: formatCents(overview.totalCents),
      detail: `em ${receivablesLabel(overview.receivableCount)}`,
      tone: "text-azul-vivo",
    },
    {
      label: "Clientes em atraso",
      icon: "people",
      value: String(overview.customerCount),
      detail: "da sua carteira",
      tone: "text-azul",
    },
    {
      label: "Maior atraso",
      icon: "clock",
      value: daysLabel(overview.oldest.maxDaysOverdue),
      detail: overview.oldest.companyName,
      tone: "text-bad",
    },
  ];
  return (
    <ul
      aria-label="Resumo dos clientes em atraso"
      className="grid min-w-0 gap-3 sm:grid-cols-3 sm:gap-4"
    >
      {figures.map(({ label, icon, value, detail, tone }) => (
        <li
          key={label}
          aria-label={label}
          className="ui-list-item border-line bg-surface-raised shadow-card flex min-w-0 flex-col gap-1 rounded-lg border p-4 sm:p-6"
        >
          <span className="font-display text-ink-muted text-caption flex items-center gap-2 font-semibold tracking-wider uppercase">
            <Icon name={icon} size={16} />
            {label}
          </span>
          <span
            className={`font-display ${tone} text-figure leading-tight font-extrabold tabular-nums`}
          >
            {value}
          </span>
          <span className="text-ink-muted truncate text-sm" title={detail}>
            {detail}
          </span>
        </li>
      ))}
    </ul>
  );
}
