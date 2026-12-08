import { parseAbsolute } from "@/shared/lib/datetime";

import { orderTimestampSchema } from "../types/order";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

function count(amount: number, one: string, many: string) {
  return `há ${amount} ${amount === 1 ? one : many}`;
}

/** How long an order has waited for finance, rounded down; never negative. */
export function waitingLabel(forwardedAt: string, now: Date): string {
  const elapsed =
    now.getTime() - parseAbsolute(orderTimestampSchema.parse(forwardedAt));
  if (elapsed >= day) return count(Math.floor(elapsed / day), "dia", "dias");
  if (elapsed >= hour)
    return count(Math.floor(elapsed / hour), "hora", "horas");
  if (elapsed >= minute)
    return count(Math.floor(elapsed / minute), "minuto", "minutos");
  return "há menos de 1 minuto";
}
