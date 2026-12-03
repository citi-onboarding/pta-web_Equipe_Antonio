import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import type { OrderItem } from "../types/order";

export function OrderItemsTable({
  items,
  onQuantity,
  onRemove,
  busy,
}: {
  items: OrderItem[];
  onQuantity: (code: string, quantity: string) => void;
  onRemove: (code: string) => void;
  busy: boolean;
}) {
  return (
    <Card title="Itens do pedido">
      {items.length === 0 ? (
        <p>Nenhum item no pedido.</p>
      ) : (
        <ul className="grid gap-4">
          {items.map((item) => (
            <li
              key={item.productCode}
              className="border-line grid min-w-0 gap-3 border-b pb-4 last:border-0 last:pb-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{item.description}</p>
                  <p className="text-ink-muted text-sm tabular-nums">
                    {item.productCode} · {item.unit} ·{" "}
                    {formatCents(item.unitPriceCents)} por unidade
                  </p>
                </div>
                {item.needsReview ? (
                  <StatusChip tone="warn" label="Para revisão" />
                ) : null}
              </div>
              <p className="tabular-nums">
                Subtotal: <strong>{formatCents(item.subtotalCents)}</strong>
              </p>
              <form
                key={`${item.productCode}-${item.quantity}`}
                noValidate
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const input = event.currentTarget.elements.namedItem(
                    "quantity",
                  ) as HTMLInputElement;
                  onQuantity(item.productCode, input.value);
                }}
              >
                <label className="font-display text-ink-muted grid gap-1 font-semibold">
                  Quantidade de {item.productCode}
                  <input
                    name="quantity"
                    type="number"
                    min={1}
                    max={9999}
                    step={1}
                    defaultValue={item.quantity}
                    className="border-line-forte bg-surface text-ink min-h-12 w-28 rounded-md border px-3 tabular-nums"
                  />
                </label>
                <Button variant="secondary" type="submit" disabled={busy}>
                  Atualizar {item.productCode}
                </Button>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onRemove(item.productCode)}
                >
                  Remover {item.productCode}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
