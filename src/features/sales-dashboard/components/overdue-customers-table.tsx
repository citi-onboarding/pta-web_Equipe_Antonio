import { Fragment, useId, useState } from "react";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";

import type {
  OverdueCustomer,
  OverdueCustomers,
} from "../types/sales-dashboard";

const ALL_PORTFOLIOS = "";

function days(count: number) {
  return count === 1 ? "1 dia" : `${count} dias`;
}

function ReceivablesList({ customer }: { customer: OverdueCustomer }) {
  return (
    <ul
      aria-label={`Títulos vencidos de ${customer.companyName}`}
      className="flex flex-col gap-2 py-2 text-sm"
    >
      {customer.receivables.map((receivable) => (
        <li
          key={receivable.number}
          className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums"
        >
          <span className="font-semibold">Título {receivable.number}</span>
          <span>{formatCents(receivable.amountCents)}</span>
          <span>Vencimento {formatCivilDate(receivable.dueOn)}</span>
          <span>{days(receivable.daysOverdue)} de atraso</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Overdue customers in the order the API returns them (longest delay first).
 * With `showSeller`, adds the seller column and a filter over the list.
 */
export function OverdueCustomersTable({
  overdue,
  showSeller,
}: {
  overdue: OverdueCustomers;
  showSeller: boolean;
}) {
  const idPrefix = useId();
  const [seller, setSeller] = useState(ALL_PORTFOLIOS);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const sellers = [...new Set(overdue.customers.map((c) => c.seller))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
  // A seller who left the list on refresh no longer filters it, and is
  // forgotten, so a later refresh that brings them back keeps every portfolio.
  const active = sellers.includes(seller) ? seller : ALL_PORTFOLIOS;
  if (active !== seller) setSeller(active);
  const visible =
    showSeller && active !== ALL_PORTFOLIOS
      ? overdue.customers.filter((customer) => customer.seller === active)
      : overdue.customers;
  const columns = showSeller ? 4 : 3;

  function toggle(code: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm opacity-75">
        Posição em {formatCivilDate(overdue.asOf)}
      </p>
      {overdue.customers.length === 0 ? (
        <p>Nenhum cliente em atraso.</p>
      ) : (
        <>
          {showSeller ? (
            <label className="flex flex-col gap-1 sm:max-w-xs">
              <span className="font-display text-ink-muted text-sm font-semibold">
                Vendedor
              </span>
              <select
                value={active}
                onChange={(event) => setSeller(event.target.value)}
                className="bg-surface text-ink border-line-forte rounded-md border px-3 py-2"
              >
                <option value={ALL_PORTFOLIOS}>Todas as carteiras</option>
                {sellers.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-current/20">
                <th scope="col" className="py-2 pr-2 font-semibold">
                  Cliente
                </th>
                {showSeller ? (
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    Vendedor
                  </th>
                ) : null}
                <th scope="col" className="py-2 pr-2 text-right font-semibold">
                  Valor vencido
                </th>
                <th scope="col" className="py-2 text-right font-semibold">
                  Maior atraso
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((customer) => {
                const isOpen = expanded.has(customer.customerCode);
                const detailsId = `${idPrefix}-${customer.customerCode}`;
                return (
                  <Fragment key={customer.customerCode}>
                    <tr className="border-b border-current/10 align-top">
                      <td className="py-2 pr-2 break-words">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={isOpen ? detailsId : undefined}
                          onClick={() => toggle(customer.customerCode)}
                          className="text-left font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
                        >
                          {customer.companyName}
                        </button>
                      </td>
                      {showSeller ? (
                        <td className="py-2 pr-2 break-words">
                          {customer.seller}
                        </td>
                      ) : null}
                      <td className="py-2 pr-2 text-right font-semibold tabular-nums">
                        {formatCents(customer.overdueCents)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {days(customer.maxDaysOverdue)}
                      </td>
                    </tr>
                    {isOpen ? (
                      <tr id={detailsId} className="border-b border-current/10">
                        <td colSpan={columns}>
                          <ReceivablesList customer={customer} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
