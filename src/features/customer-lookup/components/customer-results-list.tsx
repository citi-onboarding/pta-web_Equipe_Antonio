import type { MouseEvent } from "react";
import { Link } from "react-router-dom";

import type { CustomerListItem } from "../types/customer-lookup";
import { formatCnpj } from "@/shared/lib/format-cnpj";
import { customerStatusPresentation } from "../lib/customer-status-presentation";
import { StatusChip } from "@/shared/ui/status-chip";

export function CustomerResultsList({
  customers,
  showSeller,
  heading: Heading = "h2",
  emptyMessage = "Nenhum cliente encontrado na sua busca.",
  linkState,
  onOpen,
}: {
  customers: CustomerListItem[];
  showSeller: boolean;
  heading?: "h2" | "h3";
  emptyMessage?: string;
  /** Navigation state each record link carries, such as the list search. */
  linkState?: unknown;
  /** Called when a record link is activated, before it navigates. */
  onOpen?: (event: MouseEvent<HTMLAnchorElement>, code: string) => void;
}) {
  if (customers.length === 0) {
    return <p>{emptyMessage}</p>;
  }
  return (
    <div className="grid gap-4">
      {customers.map((customer) => {
        const status = customerStatusPresentation[customer.status];
        return (
          <section
            key={customer.code}
            aria-label={customer.companyName}
            className="border-line bg-surface-raised min-w-0 rounded-lg border p-6"
          >
            <Heading className="font-display mb-3 text-lg font-semibold break-words">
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
            </Heading>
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
                  <dd className="flex flex-wrap items-center gap-2">
                    <StatusChip tone={status.tone} label={status.label} />
                    {customer.hasOverdue ? (
                      <StatusChip tone="bad" label="Títulos vencidos" />
                    ) : null}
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
