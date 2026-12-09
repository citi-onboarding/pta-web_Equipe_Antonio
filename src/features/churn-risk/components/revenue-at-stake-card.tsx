import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";
import { Icon } from "@/shared/ui/icon";

import type { ChurnRiskCustomer } from "../types/churn-risk";

/** Proportional revenue bar showing how much of the filtered portfolio has recorded contact. */
export function RevenueAtStakeCard({
  customers,
}: {
  customers: readonly ChurnRiskCustomer[];
}) {
  const totalCents = customers.reduce(
    (sum, customer) => sum + Math.max(0, customer.revenue12mCents),
    0,
  );
  const contactedCents = customers.reduce(
    (sum, customer) =>
      sum + (customer.contactedAt ? Math.max(0, customer.revenue12mCents) : 0),
    0,
  );
  const segments = customers.filter((customer) => customer.revenue12mCents > 0);

  return (
    <Card
      title="Faturamento em jogo"
      action={
        <p className="text-ink-muted text-sm tabular-nums">
          <strong className="font-display text-ink text-base font-extrabold">
            {formatCents(contactedCents)}
          </strong>{" "}
          de {formatCents(totalCents)} já com contato registrado
        </p>
      }
    >
      {/* Flex grow shares the available width without overflowing on zero or negative figures. */}
      <div aria-hidden="true" className="risk-revenue-bar">
        {segments.map((customer) => {
          const weight = Math.max(0, customer.revenue12mCents);
          const state = customer.contactedAt ? "contacted" : customer.band;
          return (
            <span
              key={customer.customerCode}
              className="risk-revenue-segment"
              data-state={state}
              style={{ flexGrow: weight }}
            >
              {customer.contactedAt ? <Icon name="bolt" size={14} /> : null}
            </span>
          );
        })}
      </div>
      <div className="text-ink-muted text-caption mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="high"
          />
          Risco alto, sem contato
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="medium"
          />
          Risco médio, sem contato
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="risk-revenue-segment risk-revenue-key"
            data-state="contacted"
          />
          Contato registrado
        </span>
        <span>
          Cada bloco é um cliente; a largura é o faturamento dele em 12 meses.
        </span>
      </div>
    </Card>
  );
}
