import type { OrderDetail, OrderStatus } from "../types/order";

type Actor = OrderDetail["history"][number]["changedBy"];

/** The order after one more status change, recorded in its history. */
export function moveOrder(
  order: OrderDetail,
  status: OrderStatus,
  by: Actor,
  note: string | null = null,
  at = new Date(),
): OrderDetail {
  return {
    ...order,
    status,
    history: [
      ...order.history,
      {
        fromStatus: order.status,
        toStatus: status,
        changedBy: by,
        changedAt: at.toISOString(),
        note,
      },
    ],
  };
}
