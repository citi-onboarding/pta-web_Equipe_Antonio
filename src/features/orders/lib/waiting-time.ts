import { parseAbsolute } from "@/shared/lib/datetime";

import { orderTimestampSchema } from "../types/order";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

/** How long an order has waited for finance, rounded down; never negative. */
export function waitingLabel(forwardedAt: string, now: Date): string {
  const elapsed =
    now.getTime() - parseAbsolute(orderTimestampSchema.parse(forwardedAt));
  if (elapsed >= day) return `há ${Math.floor(elapsed / day)} d`;
  if (elapsed >= hour) return `há ${Math.floor(elapsed / hour)} h`;
  if (elapsed >= minute) return `há ${Math.floor(elapsed / minute)} min`;
  return "há menos de 1 min";
}
