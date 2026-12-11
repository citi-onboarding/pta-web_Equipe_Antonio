import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

import type { CustomerRecordFull } from "../types/customer-lookup";

export function CreditLimitBox({ customer }: { customer: CustomerRecordFull }) {
  const rows = [
    { part: "open", label: "− Em aberto", cents: customer.openCents },
    { part: "overdue", label: "− Vencido", cents: customer.overdueCents },
    {
      part: "available",
      label: "= Disponível",
      cents: customer.availableCents,
    },
  ];
  return (
    <Card title="Limite disponível">
      {/* The parts share the width by growing, so they can never exceed it. */}
      <div aria-hidden="true" className="credit-bar">
        {rows
          .filter(({ cents }) => cents > 0)
          .map(({ part, cents }) => (
            <span
              key={part}
              className="credit-part"
              data-part={part}
              style={{ flexGrow: cents }}
            />
          ))}
      </div>
      <dl className="mt-3 grid gap-2">
        <div className="flex items-baseline justify-between gap-4">
          <dt>Limite de crédito</dt>
          <dd className="text-right tabular-nums">
            {formatCents(customer.creditLimitCents)}
          </dd>
        </div>
        {rows.map(({ part, label, cents }) => (
          <div
            key={part}
            className={
              part === "available"
                ? "border-line mt-1 flex flex-wrap items-center justify-between gap-x-4 border-t pt-3 font-semibold"
                : "flex items-baseline justify-between gap-4"
            }
          >
            <dt>
              <span
                aria-hidden="true"
                className="credit-part credit-key"
                data-part={part}
              />
              {label}
            </dt>
            <dd
              className={`text-right tabular-nums ${
                part === "available"
                  ? "credit-available-figure font-display text-figure leading-tight font-extrabold"
                  : ""
              }`}
            >
              {formatCents(cents)}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
