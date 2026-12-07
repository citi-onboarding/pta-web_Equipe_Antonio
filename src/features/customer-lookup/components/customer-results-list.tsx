import type { MouseEvent } from "react";
import { Link } from "react-router-dom";

import type { CustomerSummary } from "../types/customer-lookup";
import { formatCnpj } from "@/shared/lib/format-cnpj";
import { customerStatusPresentation } from "../lib/customer-status-presentation";
import { StatusChip } from "@/shared/ui/status-chip";

export function CustomerResultsList({
  customers,
  showSeller,
  linkState,
  onOpen,
}: {
  customers: CustomerSummary[];
  showSeller: boolean;
  /** Navigation state each record link carries, such as the list search. */
  linkState?: unknown;
  /** Called when a record link is activated, before it navigates. */
  onOpen?: (event: MouseEvent<HTMLAnchorElement>, code: string) => void;
}) {
  if (customers.length === 0) {
    return <p>Nenhum cliente encontrado na sua busca.</p>;
  }
  return (
    <div className="grid gap-4">
      {customers.map((customer) => {
        const status = customerStatusPresentation[customer.status];
        return (
          <section
            key={customer.code}
            aria-label={customer.companyName}
            className="ui-list-item border-line bg-surface-raised focus-within:border-azul hover:border-line-forte min-w-0 rounded-lg border p-4 sm:p-6"
          >
            <h2 className="font-display mb-3 text-lg font-semibold break-words">
              <Link
                to={`/clientes/${encodeURIComponent(customer.code)}`}
                state={linkState}
                onClick={
                  onOpen ? (event) => onOpen(event, customer.code) : undefined
                }
                className="text-azul underline underline-offset-4"
              >
                {customer.companyName}
              </Link>
            </h2>
            <div className="flex min-w-0 flex-col gap-3">
              <dl className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
                <div className="min-w-0">
                  <dt className="text-ink-muted">Código</dt>
                  <dd className="break-words tabular-nums">{customer.code}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-ink-muted">CNPJ</dt>
                  <dd className="break-words tabular-nums">
                    {formatCnpj(customer.cnpj)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-ink-muted">Cidade/UF</dt>
                  <dd className="break-words">
                    {customer.city}/{customer.state}
                  </dd>
                </div>
                {showSeller ? (
                  <div className="min-w-0">
                    <dt className="text-ink-muted">Vendedor</dt>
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
          </section>
        );
      })}
    </div>
  );
}
