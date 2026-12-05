import { useEffect, useRef } from "react";

import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import { parseQuantity } from "../lib/order-lines";
import type { OrderItem } from "../types/order";

function OrderItemRow({
  item,
  onQuantity,
  onRemove,
  busy,
  failedSaves,
  onUnsaved,
}: {
  item: OrderItem;
  onQuantity: (code: string, quantity: string) => void;
  onRemove: (code: string) => void;
  busy: boolean;
  failedSaves: number;
  onUnsaved: (code: string, unsaved: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // The row stays mounted so keyboard focus survives a confirmed change; only
  // the field follows the quantity the server confirmed, also after the
  // server refuses or cannot confirm a replacement.
  useEffect(() => {
    if (input.current) input.current.value = String(item.quantity);
    onUnsaved(item.productCode, false);
  }, [item.productCode, item.quantity, failedSaves, onUnsaved]);
  // A removed line takes its unsaved field with it.
  useEffect(
    () => () => onUnsaved(item.productCode, false),
    [item.productCode, onUnsaved],
  );

  return (
    <li className="border-line grid min-w-0 gap-3 border-b pb-4 last:border-0 last:pb-0">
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
        noValidate
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onQuantity(item.productCode, input.current?.value ?? "");
        }}
      >
        <label className="font-display text-ink-muted grid gap-1 font-semibold">
          Quantidade de {item.productCode}
          <input
            ref={input}
            name="quantity"
            type="number"
            min={1}
            max={9999}
            step={1}
            defaultValue={item.quantity}
            onInput={(event) =>
              onUnsaved(
                item.productCode,
                parseQuantity(event.currentTarget.value) !== item.quantity,
              )
            }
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
  );
}

export function OrderItemsTable({
  items,
  onQuantity,
  onRemove,
  busy,
  failedSaves,
  onUnsaved,
}: {
  items: OrderItem[];
  onQuantity: (code: string, quantity: string) => void;
  onRemove: (code: string) => void;
  busy: boolean;
  failedSaves: number;
  onUnsaved: (code: string, unsaved: boolean) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const removing = useRef<string | null>(null);
  // After a confirmed removal the focused button is gone; move focus to the
  // list so keyboard users continue from it.
  useEffect(() => {
    const code = removing.current;
    removing.current = null;
    if (code && !items.some((item) => item.productCode === code))
      list.current?.focus();
  }, [items]);

  return (
    <Card title="Itens do pedido">
      <div ref={list} tabIndex={-1}>
        {items.length === 0 ? (
          <p>Nenhum item no pedido.</p>
        ) : (
          <ul className="grid gap-4">
            {items.map((item) => (
              <OrderItemRow
                key={item.productCode}
                item={item}
                busy={busy}
                failedSaves={failedSaves}
                onUnsaved={onUnsaved}
                onQuantity={onQuantity}
                onRemove={(code) => {
                  removing.current = code;
                  onRemove(code);
                }}
              />
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
