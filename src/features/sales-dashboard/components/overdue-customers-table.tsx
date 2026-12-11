import { Fragment, useId, useState } from "react";

import { formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";

import { customerCount } from "../lib/week-label";
import type {
  OverdueCustomer,
  OverdueCustomers,
} from "../types/sales-dashboard";

const ALL_PORTFOLIOS = "";

/** Customers in the card; the window starts with more. */
const CARD_ROWS = 5;
const WINDOW_ROWS = 8;

function days(count: number) {
  return count === 1 ? "1 dia" : `${count} dias`;
}

function overdueTotal(overdue: OverdueCustomers) {
  return overdue.customers.reduce(
    (sum, customer) => sum + customer.overdueCents,
    0,
  );
}

/** `3 clientes · R$ 4.700,00 · do maior atraso para o menor`. */
function OverdueOverview({ overdue }: { overdue: OverdueCustomers }) {
  return (
    <p className="text-ink-muted text-sm">
      {`${customerCount(overdue.customers.length)} · ${formatCents(
        overdueTotal(overdue),
      )} · do maior atraso para o menor`}
    </p>
  );
}

/** A red bar as long as the customer's longest delay, on the list's scale. */
function DelayBar({ days, scale }: { days: number; scale: number }) {
  return (
    <div aria-hidden="true" className="bg-bad-bg h-2 w-full rounded-sm">
      <div
        className="bg-bad h-full rounded-sm"
        style={{ width: `${(Math.max(0, days) / scale) * 100}%` }}
      />
    </div>
  );
}

function delayScale(customers: OverdueCustomer[]) {
  return Math.max(1, ...customers.map((customer) => customer.maxDaysOverdue));
}

/** The card: the customers with the longest delays, in the API order. */
export function OverdueCustomersSummary({
  overdue,
}: {
  overdue: OverdueCustomers;
}) {
  if (overdue.customers.length === 0) return <p>Nenhum cliente em atraso.</p>;
  const rows = overdue.customers.slice(0, CARD_ROWS);
  const scale = delayScale(overdue.customers);
  return (
    <div className="flex flex-col gap-4">
      <OverdueOverview overdue={overdue} />
      <ul
        aria-label="Clientes em atraso"
        className={`flex flex-col gap-3 ${
          overdue.customers.length > CARD_ROWS ? "ui-fade-cut" : ""
        }`}
      >
        {rows.map((customer) => (
          <li
            key={customer.customerCode}
            className="border-line flex items-start gap-4 border-b pb-3 last:border-b-0"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="font-semibold break-words">
                {customer.companyName}
              </span>
              <DelayBar days={customer.maxDaysOverdue} scale={scale} />
            </div>
            <div className="flex shrink-0 flex-col items-end tabular-nums">
              <span className="font-semibold">
                {formatCents(customer.overdueCents)}
              </span>
              <span className="text-bad text-sm font-semibold">
                {days(customer.maxDaysOverdue)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReceivablesList({ customer }: { customer: OverdueCustomer }) {
  return (
    <ul
      aria-label={`Títulos vencidos de ${customer.companyName}`}
      className="bg-surface-alt my-2 flex flex-col gap-3 rounded-lg p-4 text-sm"
    >
      {customer.receivables.map((receivable) => (
        <li
          key={receivable.number}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 tabular-nums"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">Título {receivable.number}</span>
            <span className="text-ink-muted">
              Venceu em {formatCivilDate(receivable.dueOn)}
            </span>
          </div>
          <span className="text-bad font-bold">
            há {days(receivable.daysOverdue)}
          </span>
          <span className="font-bold">
            {formatCents(receivable.amountCents)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The window: every portfolio in the API order (longest delay first), a
 * seller filter, and each customer's receivables on demand.
 */
export function OverdueCustomersTable({
  overdue,
}: {
  overdue: OverdueCustomers;
}) {
  const idPrefix = useId();
  const [seller, setSeller] = useState(ALL_PORTFOLIOS);
  const [showAll, setShowAll] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const sellers = [...new Set(overdue.customers.map((c) => c.seller))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
  // A seller who left the list on refresh no longer filters it, and is
  // forgotten, so a later refresh that brings them back keeps every portfolio.
  const active = sellers.includes(seller) ? seller : ALL_PORTFOLIOS;
  if (active !== seller) setSeller(active);
  const filtered =
    active === ALL_PORTFOLIOS
      ? overdue.customers
      : overdue.customers.filter((customer) => customer.seller === active);
  const visible = showAll ? filtered : filtered.slice(0, WINDOW_ROWS);
  const scale = delayScale(overdue.customers);

  function toggle(code: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  if (overdue.customers.length === 0) return <p>Nenhum cliente em atraso.</p>;

  return (
    <div className="flex flex-col gap-4">
      <OverdueOverview overdue={overdue} />
      <p className="text-ink-muted text-sm">
        Posição em {formatCivilDate(overdue.asOf)}
      </p>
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
      <div className="min-w-0 overflow-x-auto">
        <table
          aria-label="Clientes em atraso"
          className="w-full min-w-xl border-collapse text-left text-sm"
        >
          <thead>
            <tr className="border-line text-ink-muted font-display text-caption tracking-eyebrow border-b uppercase">
              <th scope="col" className="py-2 pr-2 font-semibold">
                Cliente
              </th>
              <th scope="col" className="py-2 pr-2 font-semibold">
                Vendedor
              </th>
              <th scope="col" className="py-2 pr-2 text-right font-semibold">
                Vencido
              </th>
              <th scope="col" className="py-2 pr-2 font-semibold">
                Maior atraso
              </th>
              <th scope="col" className="py-2 text-right font-semibold">
                <span className="sr-only">Títulos</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((customer) => {
              const isOpen = expanded.has(customer.customerCode);
              const detailsId = `${idPrefix}-${customer.customerCode}`;
              return (
                <Fragment key={customer.customerCode}>
                  <tr className="border-line border-b align-top">
                    <td className="py-2 pr-2 font-medium break-words">
                      {customer.companyName}
                    </td>
                    <td className="py-2 pr-2 break-words">
                      {customer.seller.split(" ")[0]}
                    </td>
                    <td className="py-2 pr-2 text-right font-semibold tabular-nums">
                      {formatCents(customer.overdueCents)}
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex items-center gap-3">
                        <DelayBar
                          days={customer.maxDaysOverdue}
                          scale={scale}
                        />
                        <span className="text-bad shrink-0 font-semibold tabular-nums">
                          {days(customer.maxDaysOverdue)}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        aria-label={`${isOpen ? "Fechar" : "Ver"} títulos de ${customer.companyName}`}
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? detailsId : undefined}
                        onClick={() => toggle(customer.customerCode)}
                        className="ui-interactive border-line-forte text-ink hover:bg-surface-alt font-display min-h-9 rounded-md border px-3 py-2 text-sm font-bold whitespace-nowrap"
                      >
                        {isOpen ? "Fechar" : "Ver títulos"}
                      </button>
                    </td>
                  </tr>
                  {isOpen ? (
                    <tr id={detailsId} className="border-line border-b">
                      <td colSpan={5}>
                        <ReceivablesList customer={customer} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {!showAll && filtered.length > WINDOW_ROWS ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="ui-interactive border-line-forte text-ink hover:bg-surface-alt font-display min-h-9 self-start rounded-md border px-3 py-2 text-sm font-bold"
        >
          {`Ver todos os ${filtered.length}`}
        </button>
      ) : null}
    </div>
  );
}
