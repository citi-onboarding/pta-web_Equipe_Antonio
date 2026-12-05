import { StatusChip } from "@/shared/ui/status-chip";

import { orderStatusPresentation } from "../lib/order-status";
import type { OrderStatus } from "../types/order";

export function OrderStatusChip({ status }: { status: OrderStatus }) {
  return <StatusChip {...orderStatusPresentation[status]} />;
}
