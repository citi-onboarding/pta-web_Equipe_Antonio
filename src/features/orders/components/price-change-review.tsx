import { useEffect, useId, useRef } from "react";

import { formatCents } from "@/shared/lib/currency";
import { Button } from "@/shared/ui/button";

import type { OrderItem } from "../types/order";
import type { PriceChange } from "../types/order-submission";

export function PriceChangeReview({
  changes,
  items,
  newTotalCents,
  disabled,
  waiting,
  describedBy,
  onConfirm,
}: {
  changes: readonly PriceChange[];
  items: readonly OrderItem[];
  newTotalCents: number;
  disabled: boolean;
  /** A save in progress: clicks wait without the button looking off. */
  waiting: boolean;
  describedBy?: string;
  onConfirm: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  // Each new conflict is a new decision, so it takes the focus again.
  useEffect(() => heading.current?.focus(), [changes]);

  return (
    <section
      aria-labelledby={titleId}
      className="border-line bg-surface-raised grid justify-items-start gap-3 rounded-lg border p-6"
    >
      <h2
        id={titleId}
        ref={heading}
        tabIndex={-1}
        className="font-display text-warn text-2xl leading-7.5 font-bold"
      >
        <span aria-hidden="true">! </span>Os preços mudaram
      </h2>
      <p>Confira os preços da tabela do ERP antes de enviar.</p>
      <ul className="divide-line w-full divide-y">
        {changes.map((change) => {
          const item = items.find(
            ({ productCode }) => productCode === change.productCode,
          );
          return (
            <li
              key={change.productCode}
              className="grid min-w-0 gap-1 py-2 break-words"
            >
              <p className="font-semibold">{item?.description}</p>
              <p className="text-ink-muted text-sm tabular-nums">
                {change.productCode}
              </p>
              <p className="tabular-nums">
                {`${formatCents(change.oldUnitPriceCents)} → ${formatCents(change.newUnitPriceCents)}`}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="font-semibold tabular-nums">
        {`Novo total: ${formatCents(newTotalCents)}`}
      </p>
      <Button
        disabled={disabled}
        busy={waiting}
        aria-describedby={describedBy}
        onClick={onConfirm}
      >
        Confirmar preços e enviar
      </Button>
    </section>
  );
}
