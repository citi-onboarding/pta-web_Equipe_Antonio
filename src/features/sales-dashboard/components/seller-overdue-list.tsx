import { useId, useState } from "react";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { StatusChip } from "@/shared/ui/status-chip";

import type {
  OverdueCustomer,
  OverdueCustomers,
} from "../types/sales-dashboard";

function ago(days: number) {
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

function titles(count: number) {
  return count === 1 ? "1 título" : `${count} títulos`;
}

function OverdueEntry({ customer }: { customer: OverdueCustomer }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const summaryId = `${id}-summary`;
  const titlesId = `${id}-titles`;

  return (
    <li className="ui-list-item border-line bg-surface-raised shadow-card rounded-lg border">
      <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg p-4 sm:p-6">
        {/* The button is named after the customer alone; its target covers
            the whole row, figures included. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? titlesId : undefined}
          aria-describedby={summaryId}
          onClick={() => setOpen((current) => !current)}
          className="ui-stretched font-display text-ink text-menu min-w-0 text-left font-bold break-words"
        >
          {customer.companyName}
        </button>
        <span
          id={summaryId}
          className="flex flex-wrap items-center gap-3 tabular-nums"
        >
          <span className="text-ink-muted text-caption">
            {titles(customer.receivables.length)}
          </span>{" "}
          <StatusChip
            tone="bad"
            icon="clock"
            label={ago(customer.maxDaysOverdue)}
          />{" "}
          <span className="font-display text-ink text-menu font-bold">
            {formatCents(customer.overdueCents)}
          </span>
        </span>
      </div>
      {open ? (
        <div id={titlesId} className="border-line border-t px-4 py-3 sm:px-6">
          <ul
            aria-label={`Títulos vencidos de ${customer.companyName}`}
            className="flex flex-col gap-2"
          >
            {customer.receivables.map((receivable) => (
              <li
                key={receivable.number}
                className="text-ink-muted flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm tabular-nums"
              >
                <span>
                  Título {receivable.number} · venceu em{" "}
                  {formatCivilDate(receivable.dueOn)} (
                  {ago(receivable.daysOverdue)})
                </span>
                <span className="text-ink font-medium">
                  {formatCents(receivable.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}

/**
 * The seller's overdue customers in the order the API returns them (longest
 * delay first), each one opening its titles. The manager's list on the
 * dashboard is another component, with the seller column and filter.
 */
export function SellerOverdueList({ overdue }: { overdue: OverdueCustomers }) {
  if (overdue.customers.length === 0) {
    return (
      <p className="border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6">
        Nenhum cliente em atraso.
      </p>
    );
  }
  return (
    <ul
      aria-label="Clientes em atraso"
      className="flex flex-col gap-4 sm:gap-6"
    >
      {overdue.customers.map((customer) => (
        <OverdueEntry key={customer.customerCode} customer={customer} />
      ))}
    </ul>
  );
}
