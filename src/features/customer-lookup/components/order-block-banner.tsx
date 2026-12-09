import { StatusChip } from "@/shared/ui/status-chip";

import { newOrderReasonPhrase } from "../lib/new-order-reasons";
import type { CustomerRecordFull } from "../types/customer-lookup";

export function OrderBlockBanner({
  customer,
}: {
  customer: CustomerRecordFull;
}) {
  if (customer.newOrder.allowed) return null;

  return (
    <div
      role="status"
      className="border-bad bg-bad-bg text-bad grid justify-items-start gap-2 rounded-md border p-4"
    >
      {customer.newOrder.reasons.map((reason) => (
        <StatusChip
          key={reason}
          tone="bad"
          label={`Pedido bloqueado: ${newOrderReasonPhrase[reason]}`}
        />
      ))}
    </div>
  );
}
