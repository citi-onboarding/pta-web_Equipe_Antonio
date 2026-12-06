import type { OrderItemInput } from "../api/update-order-items";

type Result =
  | { ok: true; items: OrderItemInput[] }
  | {
      ok: false;
      reason: "invalid-quantity" | "quantity-too-large" | "too-many-items";
    };

function validQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= 9999;
}

/** Shown for a quantity that is not an integer from 1 to 9,999. */
export const INVALID_QUANTITY_MESSAGE =
  "Informe uma quantidade inteira de 1 a 9.999.";

export function parseQuantity(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const quantity = Number(trimmed);
  return validQuantity(quantity) ? quantity : null;
}

export function addLine(
  items: OrderItemInput[],
  productCode: string,
  quantity: number,
): Result {
  if (!validQuantity(quantity))
    return { ok: false, reason: "invalid-quantity" };
  const existing = items.find((item) => item.productCode === productCode);
  if (existing) {
    if (existing.quantity + quantity > 9999)
      return { ok: false, reason: "quantity-too-large" };
    return {
      ok: true,
      items: items.map((item) =>
        item.productCode === productCode
          ? { productCode, quantity: existing.quantity + quantity }
          : item,
      ),
    };
  }
  if (items.length >= 50) return { ok: false, reason: "too-many-items" };
  return { ok: true, items: [...items, { productCode, quantity }] };
}

export function setLineQuantity(
  items: OrderItemInput[],
  productCode: string,
  quantity: number,
): Result {
  if (!validQuantity(quantity))
    return { ok: false, reason: "invalid-quantity" };
  return {
    ok: true,
    items: items.map((item) =>
      item.productCode === productCode ? { productCode, quantity } : item,
    ),
  };
}

export function removeLine(
  items: OrderItemInput[],
  productCode: string,
): OrderItemInput[] {
  return items.filter((item) => item.productCode !== productCode);
}
