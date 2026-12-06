import { parseAbsolute } from "@/shared/lib/datetime";

import type { OrderDetail, OrderStatus } from "../types/order";

/** When the order last entered a status, by the server clock. */
export function lastEnteredAt(
  { history }: Pick<OrderDetail, "history">,
  status: OrderStatus,
): number | undefined {
  const entry = history.findLast(({ toStatus }) => toStatus === status);
  return entry ? parseAbsolute(entry.changedAt) : undefined;
}

/**
 * What is left of a wait that started at a server time. It never exceeds the
 * whole wait from now, so a device clock running behind cannot stretch it.
 */
export function remainingWait(
  since: number,
  waitMs: number,
  now: number,
): number {
  return Math.min(waitMs, Math.max(0, since + waitMs - now));
}
