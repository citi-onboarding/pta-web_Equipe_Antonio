import { formatCents } from "@/shared/lib/currency";
import { formatCivilDate } from "@/shared/lib/civil-date";
import { Card } from "@/shared/ui/card";

import type { CustomerRecordFull } from "../types/customer-lookup";

export function OverdueReceivables({
  customer,
}: {
  customer: CustomerRecordFull;
}) {
  return (
    <Card title="Títulos vencidos">
      {customer.overdueReceivables.length === 0 ? (
        <p>Nenhum título vencido.</p>
      ) : (
        <ul className="grid gap-3">
          {customer.overdueReceivables.map((receivable) => (
            <li
              key={receivable.number}
              className="border-line grid min-w-0 grid-cols-2 gap-2 rounded-md border p-3 text-center sm:grid-cols-4"
            >
              <div className="min-w-0">
                <p className="text-ink-muted text-sm">Título</p>
                <p className="break-words tabular-nums">{receivable.number}</p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-sm">Vencimento</p>
                <p className="tabular-nums">
                  {formatCivilDate(receivable.dueOn)}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-sm">Dias de atraso</p>
                <p className="text-bad font-semibold">
                  {receivable.daysOverdue}{" "}
                  {receivable.daysOverdue === 1 ? "dia" : "dias"}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-ink-muted text-sm">Valor</p>
                <p className="font-semibold tabular-nums">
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
