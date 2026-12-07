import { formatCnpj } from "@/shared/lib/format-cnpj";
import { customerStatusPresentation } from "../lib/customer-status-presentation";
import type { CustomerRecord } from "../types/customer-lookup";
import { StatusChip } from "@/shared/ui/status-chip";

export function CustomerRecordHeader({
  customer,
}: {
  customer: CustomerRecord;
}) {
  const status = customerStatusPresentation[customer.status];
  return (
    <header className="border-line bg-surface-raised grid min-w-0 gap-4 rounded-lg border p-4 sm:p-6">
      <div className="grid min-w-0 justify-items-start gap-3">
        <h1 className="font-display text-3xl font-extrabold tracking-tight break-words sm:text-4xl">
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
    </header>
  );
}
