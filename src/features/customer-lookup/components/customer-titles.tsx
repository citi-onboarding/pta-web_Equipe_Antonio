import { formatCents } from "@/shared/lib/currency";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";

import type { CustomerRecord, CustomerTitle } from "../types/customer-lookup";

function titleStatus(title: CustomerTitle, asOf: string): string {
  if (title.paidOn) return `Pago em ${formatCivilDate(title.paidOn)}`;
  return title.dueOn < asOf ? "Vencido" : "Em aberto";
}

export function CustomerTitles({ customer }: { customer: CustomerRecord }) {
  const titleOccurrences = new Map<string, number>();

  return (
    <Card title="Títulos">
      {customer.titles.length === 0 ? (
        <p>Nenhum título disponível.</p>
      ) : (
        <ul className="grid gap-3">
          {customer.titles.map((title) => {
            const signature = [
              title.number,
              title.issuedOn,
              title.dueOn,
              title.amountCents,
              title.paidOn,
            ].join(":");
            const occurrence = titleOccurrences.get(signature) ?? 0;
            titleOccurrences.set(signature, occurrence + 1);

            return (
              <li
                key={`${signature}:${occurrence}`}
                className="border-line grid min-w-0 gap-3 rounded-md border p-3 sm:grid-cols-5"
              >
                <div>
                  <p className="text-ink-muted text-sm">Número</p>
                  <p className="tabular-nums">{title.number}</p>
                </div>
                <div>
                  <p className="text-ink-muted text-sm">Valor</p>
                  <p className="tabular-nums">
                    {formatCents(title.amountCents)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted text-sm">Emissão</p>
                  <p className="tabular-nums">
                    {formatCivilDate(title.issuedOn)}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted text-sm">Vencimento</p>
                  <p className="tabular-nums">{formatCivilDate(title.dueOn)}</p>
                </div>
                <div>
                  <p className="text-ink-muted text-sm">Situação</p>
                  <p className="tabular-nums">
                    {titleStatus(title, customer.asOf)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
