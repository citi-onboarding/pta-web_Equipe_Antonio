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
    <div className="customer-grid">
      {customers.map((customer) => {
        const status = customerStatusPresentation[customer.status];
        return (
          <section
            key={customer.code}
            aria-label={customer.companyName}
            className="ui-list-item border-line bg-surface-raised shadow-card focus-within:border-azul hover:border-line-forte grid min-w-0 content-start gap-1 rounded-lg border p-4 text-sm sm:p-6"
          >
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
              <Heading className="font-display min-w-0 flex-[1_1_12rem] text-base leading-6 font-bold break-words">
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
              <span className="flex shrink-0 flex-wrap justify-end gap-2">
                <StatusChip tone={status.tone} label={status.label} />
                {customer.hasOverdue ? (
                  <StatusChip tone="bad" label="Títulos vencidos" />
                ) : null}
              </span>
            </div>
            <p className="text-ink-muted mt-1 break-words">
              <span className="tabular-nums">{customer.code}</span> · CNPJ{" "}
              <span className="tabular-nums">{formatCnpj(customer.cnpj)}</span>
            </p>
            <p className="break-words">
              {customer.city}/{customer.state}
            </p>
            {showSeller ? (
              <p className="text-ink-muted break-words">
                Vendedor: <span>{customer.seller}</span>
              </p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
