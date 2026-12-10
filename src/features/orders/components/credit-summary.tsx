import { formatCents } from "@/shared/lib/currency";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import type { CreditSource, Order } from "../types/order";

export function CreditSummary({
  order,
  creditSource,
}: {
  order: Order;
  creditSource?: CreditSource;
}) {
  // The server decides credit; the warning follows its figure.
  const overLimit = order.credit.exceedsCents > 0;
  return (
    <Card title="Resumo do pedido">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="tabular-nums">
          Total: <strong>{formatCents(order.totalCents)}</strong>
        </p>
        <p className="tabular-nums">
          Disponível:{" "}
          <strong>{formatCents(order.credit.availableCents)}</strong>
        </p>
      </div>
      <div className="text-ink-muted mt-2 grid gap-1 text-sm">
        {creditSource ? (
          <p>Disponível já descontando os pedidos em trânsito.</p>
        ) : null}
        <p>O número que vale é o do envio.</p>
        {creditSource === "synced" ? (
          <p>Números da última sincronização com o ERP.</p>
        ) : null}
      </div>
      {overLimit ? (
        <div className="mt-4 grid justify-items-start gap-2" role="alert">
          <StatusChip tone="warn" label="Acima do limite disponível" />
          <p>
            O pedido excede o limite em {formatCents(order.credit.exceedsCents)}
            .
          </p>
        </div>
      ) : null}
    </Card>
  );
}
