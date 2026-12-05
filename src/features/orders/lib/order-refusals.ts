import type { OrderDetail, OrderStatusChange } from "../types/order";

/** A refusal of the ERP takes the order from sending back to draft. */
function isRefusal({ fromStatus, toStatus }: OrderStatusChange) {
  return fromStatus === "SENDING" && toStatus === "DRAFT";
}

export function countRefusals({ history }: OrderDetail) {
  return history.filter(isRefusal).length;
}

/** The reason of the refusal, while nothing else happened to the order since. */
export function lastRefusalNote({ history }: OrderDetail) {
  const last = history.at(-1);
  return last && isRefusal(last) ? last.note?.trim() : undefined;
}
