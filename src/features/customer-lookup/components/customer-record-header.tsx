import type { ReactNode } from "react";

import { formatCnpj } from "@/shared/lib/format-cnpj";
import { customerStatusPresentation } from "../lib/customer-status-presentation";
import type { CustomerRecord } from "../types/customer-lookup";
import { StatusChip } from "@/shared/ui/status-chip";

export function CustomerRecordHeader({
  customer,
  freshness,
  historyLink,
}: {
  customer: CustomerRecord;
  /** Link to the customer history, shown inside the card. */
  historyLink?: ReactNode;
  /** The age of the data and the action that renews it. */
  freshness: ReactNode;
}) {
  const status = customerStatusPresentation[customer.status];
  const facts = [
    { label: "Segmento", value: customer.segment },
    { label: "Cidade/UF", value: `${customer.city}/${customer.state}` },
    { label: "Vendedor", value: customer.seller },
    { label: "Status", value: status.label },
  ];
  return (
    <header className="border-line bg-surface-raised shadow-card grid min-w-0 gap-2 rounded-lg border p-4 sm:p-6">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="font-display text-record min-w-0 leading-tight font-bold break-words">
          {customer.companyName}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={status.tone} label={status.label} />
          {customer.access === "FULL" &&
          customer.overdueReceivables.length > 0 ? (
            <StatusChip tone="bad" label="Títulos vencidos" />
          ) : null}
        </div>
      </div>
      <p className="text-ink-muted break-words">
        <span className="tabular-nums">{customer.code}</span>
        <span aria-hidden="true"> · </span>
        <span>
          CNPJ <span className="tabular-nums">{formatCnpj(customer.cnpj)}</span>
        </span>
      </p>
      <dl className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="text-ink-muted text-sm">{label}</dt>
            <dd className="font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {freshness}
      {historyLink}
    </header>
  );
}
