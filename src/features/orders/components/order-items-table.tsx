import { useEffect, useId, useRef, useState } from "react";

import { formatCents } from "@/shared/lib/currency";
import type { OrderImport } from "@/shared/lib/order-import";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import { INVALID_QUANTITY_MESSAGE, parseQuantity } from "../lib/order-lines";
import type { OrderItem } from "../types/order";

/** How long a typed quantity waits before it is saved on its own. */
export const QUANTITY_SAVE_DELAY_MS = 600;

export type OrderQuantityChangeHandler = (
  code: string,
  quantity: number,
) => "restore-quantity" | void;

function OrderItemRow({
  item,
  wanted,
  onQuantity,
  onRemove,
  busy,
  locked,
  failedSaves,
  refused,
  onUnsaved,
  printedPrices,
}: {
  item: OrderItem;
  /** The quantity the page still has to save for this line, if any. */
  wanted: number | undefined;
  onQuantity: OrderQuantityChangeHandler;
  onRemove: (code: string) => void;
  /** A save is in progress: removal waits without looking unavailable. */
  busy: boolean;
  /** No edit can be saved now: the draft is being checked or was sent. */
  locked: boolean;
  failedSaves: number;
  /** The ERP refused this product in the last send. */
  refused: boolean;
  onUnsaved: (code: string, unsaved: boolean) => void;
  printedPrices: readonly number[];
}) {
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seenFailures = useRef(failedSaves);
  const [invalid, setInvalid] = useState(false);
  const errorId = useId();

  // The row stays mounted so keyboard focus survives a confirmed change. The
  // field follows the confirmed quantity unless the seller is typing or the
  // page still has a different quantity to save for this line: a
  // confirmation of 5 never overwrites a typed 7. After a refused or
  // unconfirmed save every field returns to the draft.
  useEffect(() => {
    const field = input.current;
    if (!field) return;
    const failed = seenFailures.current !== failedSaves;
    seenFailures.current = failedSaves;
    if (!failed) {
      if (timer.current !== undefined) return;
      if (wanted !== undefined && wanted !== item.quantity) return;
    }
    clearTimeout(timer.current);
    timer.current = undefined;
    field.value = String(item.quantity);
    setInvalid(false);
  }, [item.quantity, wanted, failedSaves]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function commit() {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (locked) return;
    const field = input.current;
    if (!field) return;
    const quantity = parseQuantity(field.value);
    // An invalid entry stays for correction with its message on this line.
    setInvalid(quantity === null);
    if (quantity === null) return;
    if (onQuantity(item.productCode, quantity) !== "restore-quantity") return;

    const previous = wanted ?? item.quantity;
    field.value = String(previous);
    onUnsaved(item.productCode, previous !== item.quantity);
  }
  // A delayed save must use the draft confirmed by then, not the one shown
  // when the seller typed: the timer calls the latest commit.
  const latestCommit = useRef(commit);
  useEffect(() => {
    latestCommit.current = commit;
  });

  // The send stays locked while this field differs from the confirmed
  // quantity. This runs after the effect above has decided whether the field
  // follows the confirmation, so a queued 7 keeps the lock over a confirmed 5.
  useEffect(() => {
    const field = input.current;
    if (!field) return;
    onUnsaved(item.productCode, parseQuantity(field.value) !== item.quantity);
  }, [item.productCode, item.quantity, wanted, failedSaves, onUnsaved]);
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
        {item.needsReview || refused ? (
          <div className="flex flex-wrap gap-2">
            {refused ? (
              <StatusChip tone="bad" label="Recusado pelo ERP" />
            ) : null}
            {item.needsReview ? (
              <StatusChip tone="warn" label="Para revisão" />
            ) : null}
          </div>
        ) : null}
      </div>
      <p className="tabular-nums">
        Subtotal: <strong>{formatCents(item.subtotalCents)}</strong>
      </p>
      {printedPrices.map((printedPrice) => (
        <p
          key={printedPrice}
          role="note"
          className="border-warn bg-warn-bg text-warn rounded-md border px-3 py-2 tabular-nums"
        >
          No PDF: {formatCents(printedPrice)} · Vale o ERP:{" "}
          {formatCents(item.unitPriceCents)}
        </p>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-display text-ink-muted grid gap-1 font-semibold">
          Quantidade de {item.productCode}
          <input
            ref={input}
            name="quantity"
            type="number"
            min={1}
            max={9999}
            step={1}
            inputMode="numeric"
            readOnly={locked}
            defaultValue={item.quantity}
            aria-invalid={invalid ? true : undefined}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => {
              if (locked) return;
              onUnsaved(
                item.productCode,
                parseQuantity(event.currentTarget.value) !== item.quantity,
              );
              if (parseQuantity(event.currentTarget.value) !== null)
                setInvalid(false);
              clearTimeout(timer.current);
              timer.current = setTimeout(
                () => latestCommit.current(),
                QUANTITY_SAVE_DELAY_MS,
              );
            }}
            onBlur={() => {
              if (timer.current !== undefined) commit();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              }
            }}
            className="border-line-forte bg-surface text-ink read-only:bg-surface-alt min-h-12 w-28 rounded-md border px-3 tabular-nums"
          />
        </label>
        <Button
          variant="secondary"
          disabled={locked}
          busy={busy}
          aria-label={`Remover item: ${item.description}`}
          onClick={() => onRemove(item.productCode)}
        >
          Remover item
        </Button>
      </div>
      {invalid ? (
        <p id={errorId} role="alert" className="text-bad">
          {INVALID_QUANTITY_MESSAGE}
        </p>
      ) : null}
    </li>
  );
}

export function OrderItemsTable({
  items,
  wantedQuantities,
  onQuantity,
  onRemove,
  busy,
  locked,
  failedSaves,
  refusedCodes = [],
  onUnsaved,
  importLines = [],
}: {
  items: OrderItem[];
  /** Quantities typed and not confirmed yet, by product code. */
  wantedQuantities: ReadonlyMap<string, number>;
  onQuantity: OrderQuantityChangeHandler;
  onRemove: (code: string) => void;
  busy: boolean;
  locked: boolean;
  failedSaves: number;
  /** Products the ERP refused in the last send. */
  refusedCodes?: readonly string[];
  onUnsaved: (code: string, unsaved: boolean) => void;
  importLines?: OrderImport["lines"];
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
                wanted={wantedQuantities.get(item.productCode)}
                busy={busy}
                locked={locked}
                failedSaves={failedSaves}
                refused={refusedCodes.includes(item.productCode)}
                onUnsaved={onUnsaved}
                printedPrices={[
                  ...new Set(
                    importLines
                      .filter(
                        (line) =>
                          line.productCode === item.productCode &&
                          line.printedUnitPriceCents !== null &&
                          line.printedUnitPriceCents !== item.unitPriceCents,
                      )
                      .map((line) => line.printedUnitPriceCents)
                      .filter((price): price is number => price !== null),
                  ),
                ]}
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
