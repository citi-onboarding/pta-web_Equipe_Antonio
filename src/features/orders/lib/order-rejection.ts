import type { OrderDetail } from "../types/order";

/** The reason finance gave, while nothing else happened to the order since. */
export function lastRejectionNote({
  status,
  history,
}: Pick<OrderDetail, "status" | "history">) {
  const last = history.at(-1);
  const rejected =
    status === "REJECTED" &&
    last?.fromStatus === "AWAITING_FINANCE" &&
    last.toStatus === "REJECTED";
  return rejected ? last.note?.trim() || undefined : undefined;
}
