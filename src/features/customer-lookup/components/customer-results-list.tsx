import { Link } from "react-router-dom";

import type { CustomerSummary } from "../types/customer-lookup";
import { formatCnpj } from "../lib/format-cnpj";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

const statusPresentation = {
  ATIVO: { label: "Ativo", tone: "ok" },
  BLOQUEADO: { label: "Bloqueado", tone: "bad" },
  INATIVO: { label: "Inativo", tone: "warn" },
} as const;

export function CustomerResultsList({
  customers,
  showSeller,
}: {
  customers: CustomerSummary[];
  showSeller: boolean;
}) {
  if (customers.length === 0) {
    return <p>Nenhum cliente encontrado na sua busca.</p>;
  }
  return (
    <div className="grid gap-4">
      {customers.map((customer) => {
        const status = statusPresentation[customer.status];
        return (
          <Card
            key={customer.code}
            title={customer.companyName}
            className="min-w-0"
          >
            <div className="flex min-w-0 flex-col gap-3">
              <Link
                to={`/clientes/${encodeURIComponent(customer.code)}`}
                className="text-lg font-semibold break-words underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                {customer.companyName}
              </Link>
              <dl className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="opacity-75">Código</dt>
                  <dd className="break-words tabular-nums">{customer.code}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="opacity-75">CNPJ</dt>
                  <dd className="break-words tabular-nums">
                    {formatCnpj(customer.cnpj)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="opacity-75">Cidade/UF</dt>
                  <dd className="break-words">
                    {customer.city}/{customer.state}
                  </dd>
                </div>
                {showSeller ? (
                  <div className="min-w-0">
                    <dt className="opacity-75">Vendedor</dt>
                    <dd className="break-words">{customer.seller}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="sr-only">Status</dt>
                  <dd>
                    <StatusChip tone={status.tone} label={status.label} />
                  </dd>
                </div>
              </dl>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
