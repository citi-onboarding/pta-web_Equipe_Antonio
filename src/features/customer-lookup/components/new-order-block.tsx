import { useId } from "react";

import { newOrderReasonCopy } from "../lib/new-order-reasons";
import type { CustomerRecordFull } from "../types/customer-lookup";
import { Button } from "@/shared/ui/button";

export function NewOrderBlock({
  customer,
  canCreate,
  creating = false,
  createError = null,
  notice = null,
  onCreate,
}: {
  customer: CustomerRecordFull;
  canCreate: boolean;
  creating?: boolean;
  createError?: string | null;
  notice?: string | null;
  onCreate: () => void;
}) {
  const descriptionId = useId();
  const messages = customer.newOrder.reasons.map(
    (reason) => newOrderReasonCopy[reason],
  );
  const unavailable = !canCreate || !customer.newOrder.allowed || creating;
  const description =
    messages.length > 0
      ? messages
      : !canCreate
        ? ["Somente vendedores podem iniciar pedidos."]
        : creating
          ? ["Criando pedido…"]
          : [];

  return (
    <div className="grid justify-items-start gap-2">
      <Button
        type="button"
        disabled={unavailable}
        aria-describedby={description.length ? descriptionId : undefined}
        className="w-full sm:min-h-10 sm:w-auto sm:px-4 sm:py-2"
        onClick={onCreate}
      >
        + Novo pedido
      </Button>
      <div id={descriptionId} className="text-ink-muted grid gap-1 text-sm">
        {description.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
      {notice ? <p>{notice}</p> : null}
      {createError ? <p role="alert">{createError}</p> : null}
    </div>
  );
}
