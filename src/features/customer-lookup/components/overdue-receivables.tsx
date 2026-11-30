import { formatCents } from "@/shared/lib/currency";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";

import type { CustomerRecord } from "../types/customer-lookup";

export function OverdueReceivables({ customer }: { customer: CustomerRecord }) {
  return (
    <Card title="Títulos vencidos">
      {customer.overdueReceivables.length === 0 ? (
        <p>Nenhum título vencido.</p>
      ) : (
        <ul className="grid gap-3">
          {customer.overdueReceivables.map((receivable) => (
            <li
              key={receivable.number}
              className="grid min-w-0 gap-2 rounded-md border border-current/20 p-3 sm:grid-cols-4"
            >
              <div className="min-w-0">
                <p className="text-sm opacity-75">Título</p>
                <p className="break-words tabular-nums">{receivable.number}</p>
              </div>
              <div className="min-w-0">
                <p className="text-sm opacity-75">Vencimento</p>
                <p className="tabular-nums">
                  {formatCivilDate(receivable.dueOn)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm opacity-75">Dias de atraso</p>
                <p>
                  {receivable.daysOverdue}{" "}
                  {receivable.daysOverdue === 1 ? "dia" : "dias"}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-sm opacity-75">Valor</p>
                <p className="tabular-nums">
                  {formatCents(receivable.amountCents)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
