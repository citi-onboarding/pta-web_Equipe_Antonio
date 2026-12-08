import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";

import type { CustomerRecordFull } from "../types/customer-lookup";

export function CreditLimitBox({ customer }: { customer: CustomerRecordFull }) {
  return (
    <Card title="Limite disponível">
      <dl className="grid gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <dt>Limite de crédito</dt>
          <dd className="text-right tabular-nums">
            {formatCents(customer.creditLimitCents)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt>− Em aberto</dt>
          <dd className="text-right tabular-nums">
            {formatCents(customer.openCents)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt>− Vencido</dt>
          <dd className="text-right tabular-nums">
            {formatCents(customer.overdueCents)}
          </dd>
        </div>
        <div className="border-line flex items-baseline justify-between gap-4 border-t pt-3 text-lg font-semibold">
          <dt>= Disponível</dt>
          <dd className="text-right tabular-nums">
            {formatCents(customer.availableCents)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
