import type { ReactNode } from "react";

import { formatCnpj } from "@/shared/lib/format-cnpj";
import { customerStatusPresentation } from "../lib/customer-status-presentation";
import type { CustomerRecord } from "../types/customer-lookup";
import { StatusChip } from "@/shared/ui/status-chip";

export function CustomerRecordHeader({
  customer,
  freshness,
}: {
  customer: CustomerRecord;
  /** The age of the data and the action that renews it. */
  freshness: ReactNode;
}) {
  const status = customerStatusPresentation[customer.status];
  return (
    <header className="grid min-w-0 gap-4">
      <div className="grid min-w-0 justify-items-start gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight break-words">
          {customer.companyName}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={status.tone} label={status.label} />
          {customer.overdueReceivables.length > 0 ? (
            <StatusChip tone="bad" label="Títulos vencidos" />
          ) : null}
        </div>
      </div>
      <p className="break-words">
        <span className="tabular-nums">{customer.code}</span>
        <span aria-hidden="true"> · </span>
        <span>
          CNPJ <span className="tabular-nums">{formatCnpj(customer.cnpj)}</span>
        </span>
      </p>
      <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-ink-muted text-sm">Segmento</dt>
          <dd className="break-words">{customer.segment}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-muted text-sm">Cidade/UF</dt>
          <dd className="break-words">
            {customer.city}/{customer.state}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-ink-muted text-sm">Vendedor</dt>
          <dd className="break-words">{customer.seller}</dd>
        </div>
        <div>
          <dt className="text-ink-muted text-sm">Status</dt>
          <dd>{status.label}</dd>
        </div>
      </dl>
      {freshness}
    </header>
  );
}
