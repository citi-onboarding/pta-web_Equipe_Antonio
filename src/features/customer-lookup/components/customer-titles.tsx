import { useState } from "react";

import { daysBetween, formatCivilDate } from "@/shared/lib/civil-date";
import { formatCents } from "@/shared/lib/currency";
import { moneyGlow } from "@/shared/lib/money-glow";
import { Card } from "@/shared/ui/card";
import { DataTable } from "@/shared/ui/data-table";
import type { DataTableColumn } from "@/shared/ui/data-table";
import { StatusChip } from "@/shared/ui/status-chip";

import { showsAccountStanding } from "../lib/customer-record-access";
import type { CustomerRecord, CustomerTitle } from "../types/customer-lookup";

const COLLAPSED_ROWS = 8;

type TitleState = "paid" | "overdue" | "open";

function titleState(title: CustomerTitle, asOf: string): TitleState {
  if (title.paidOn) return "paid";
  return title.dueOn < asOf ? "overdue" : "open";
}

const stateOrder: Record<TitleState, number> = {
  overdue: 0,
  open: 1,
  paid: 2,
};

function dueHint(dueOn: string, asOf: string): string {
  const days = daysBetween(asOf, dueOn);
  if (days === 0) return "hoje";
  const count = Math.abs(days);
  const unit = count === 1 ? "dia" : "dias";
  return days > 0 ? `em ${count} ${unit}` : `há ${count} ${unit}`;
}

export function CustomerTitles({ customer }: { customer: CustomerRecord }) {
  const [expanded, setExpanded] = useState(false);
  const { asOf } = customer;

  const sorted = customer.titles
    .map((title) => ({ title, state: titleState(title, asOf) }))
    .sort(
      (a, b) =>
        stateOrder[a.state] - stateOrder[b.state] ||
        (a.state === "paid"
          ? b.title.dueOn.localeCompare(a.title.dueOn)
          : a.title.dueOn.localeCompare(b.title.dueOn)),
    );

  const largest = Math.max(1, ...sorted.map((row) => row.title.amountCents));
  const unpaid = sorted.filter((row) => row.state !== "paid");
  const openCents = unpaid.reduce((sum, row) => sum + row.title.amountCents, 0);
  const overdue = sorted.filter((row) => row.state === "overdue");
  const overdueCents = overdue.reduce(
    (sum, row) => sum + row.title.amountCents,
    0,
  );
  const collapsible = sorted.length > COLLAPSED_ROWS;
  const visible =
    collapsible && !expanded ? sorted.slice(0, COLLAPSED_ROWS) : sorted;

  const columns: DataTableColumn<(typeof sorted)[number]>[] = [
    {
      header: "Número",
      cell: ({ title }) => <span className="tabular-nums">{title.number}</span>,
    },
    {
      header: "Valor",
      cell: ({ title }) => (
        <span
          className="text-azul block font-bold tabular-nums @3xl:text-right"
          style={moneyGlow(title.amountCents / largest)}
        >
          {formatCents(title.amountCents)}
        </span>
      ),
    },
    {
      header: "Emissão",
      cell: ({ title }) => (
        <span className="tabular-nums">{formatCivilDate(title.issuedOn)}</span>
      ),
    },
    {
      header: "Vencimento",
      cell: ({ title, state }) => (
        <>
          <span className="block tabular-nums">
            {formatCivilDate(title.dueOn)}
          </span>
          {state !== "paid" ? (
            <span className="text-ink-muted text-caption block">
              {dueHint(title.dueOn, asOf)}
            </span>
          ) : null}
        </>
      ),
    },
    {
      header: "Situação",
      cell: ({ title, state }) =>
        state === "paid" ? (
          <StatusChip
            tone="ok"
            label={`Pago em ${formatCivilDate(title.paidOn!)}`}
          />
        ) : state === "overdue" ? (
          <StatusChip tone="bad" label="Vencido" />
        ) : (
          <StatusChip tone="neutral" label="Em aberto" />
        ),
    },
  ];

  return (
    <Card title="Títulos">
      {customer.titles.length === 0 ? (
        <p>Nenhum título disponível.</p>
      ) : (
        <div className="grid gap-3">
          <p className="text-ink-muted text-sm font-medium tabular-nums">
            {sorted.length} {sorted.length === 1 ? "título" : "títulos"} ·{" "}
            {formatCents(openCents)} em aberto
            {showsAccountStanding(customer) && overdue.length > 0
              ? ` · ${formatCents(overdueCents)} vencidos`
              : ""}
          </p>
          <DataTable
            label="Títulos do cliente"
            columns={columns}
            rows={visible}
            rowKey={({ title }) => title.number}
            needsAttention={({ state }) => state === "overdue"}
          />
          {collapsible ? (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
              className="text-azul font-display focus-visible:outline-azul justify-self-start rounded-md px-2 py-1 text-sm font-semibold hover:underline focus-visible:outline-2"
            >
              {expanded ? "Mostrar menos" : `Mostrar todos (${sorted.length})`}
            </button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
