import { useId } from "react";

import { newOrderReasonCopy } from "../lib/new-order-reasons";
import type { CustomerRecord } from "../types/customer-lookup";
import { Button } from "@/shared/ui/button";

export function NewOrderBlock({ customer }: { customer: CustomerRecord }) {
  const descriptionId = useId();
  const messages = customer.newOrder.reasons.map(
    (reason) => newOrderReasonCopy[reason],
  );
  const description =
    messages.length > 0
      ? messages
      : ["A montagem de pedido chega na versão de 07/12"];

  return (
    <div className="grid justify-items-start gap-3">
      <Button
        type="button"
        disabled
        aria-describedby={descriptionId}
        className="w-full sm:w-auto"
      >
        + Novo pedido
      </Button>
      <div id={descriptionId} className="grid gap-1">
        {description.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
    </div>
  );
}
