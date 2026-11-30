import { Link } from "react-router-dom";

import { formatCnpj } from "../lib/format-cnpj";
import type { CustomerRecord } from "../types/customer-lookup";
import { StatusChip } from "@/shared/ui/status-chip";

const statusPresentation = {
  ATIVO: { label: "Ativo", tone: "ok" },
  BLOQUEADO: { label: "Bloqueado", tone: "bad" },
  INATIVO: { label: "Inativo", tone: "warn" },
} as const;

export function CustomerRecordHeader({
  customer,
}: {
  customer: CustomerRecord;
}) {
  const status = statusPresentation[customer.status];
  return (
    <header className="grid min-w-0 gap-4">
      <Link
        to="/clientes"
        className="w-fit font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
      >
        ← Clientes
      </Link>
      <div className="grid min-w-0 gap-3">
        <h1 className="text-3xl font-semibold tracking-tight break-words">
          {customer.companyName}
        </h1>
        <StatusChip tone={status.tone} label={status.label} />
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
          <dt className="text-sm opacity-75">Segmento</dt>
          <dd className="break-words">{customer.segment}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm opacity-75">Cidade/UF</dt>
          <dd className="break-words">
            {customer.city}/{customer.state}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm opacity-75">Vendedor</dt>
          <dd className="break-words">{customer.seller}</dd>
        </div>
        <div>
          <dt className="text-sm opacity-75">Status</dt>
          <dd>{status.label}</dd>
        </div>
      </dl>
    </header>
  );
}
