import { parseAbsolute } from "@/shared/lib/datetime";

import { orderTimestampSchema } from "../types/order";
import type { FinanceQueueOrder } from "../types/finance";

const day = 24 * 60 * 60_000;

/** An order that waited this many days or more is late. */
export const lateAfterDays = 7;

export type QueueFilter = "all" | "within" | "board" | "late";
export type QueueSort = "oldest" | "newest" | "excess";

export const queueFilterOptions: readonly {
  value: QueueFilter;
  label: string;
}[] = [
  { value: "all", label: "Todos" },
  { value: "within", label: "Dentro da alçada" },
  { value: "board", label: "Precisa da diretoria" },
  { value: "late", label: `Parados há ${lateAfterDays}+ dias` },
];

export const queueSortOptions: readonly { value: QueueSort; label: string }[] =
  [
    { value: "oldest", label: "Mais antigos" },
    { value: "newest", label: "Mais recentes" },
    { value: "excess", label: "Maior excesso" },
  ];

function waitedMs(order: FinanceQueueOrder, now: Date): number {
  return Math.max(
    0,
    now.getTime() -
      parseAbsolute(orderTimestampSchema.parse(order.forwardedAt)),
  );
}

/** Whole days an order has waited; never negative. */
export function waitedDays(order: FinanceQueueOrder, now: Date): number {
  return Math.floor(waitedMs(order, now) / day);
}

export function isLate(order: FinanceQueueOrder, now: Date): boolean {
  return waitedDays(order, now) >= lateAfterDays;
}

/** Blue while the wait is normal; red only for a late order. */
export function ageTone(
  order: FinanceQueueOrder,
  now: Date,
): "neutral" | "bad" {
  return isLate(order, now) ? "bad" : "neutral";
}

/** 0 (fresh) to 100 (ten days or more): how far the accent goes to red. */
export function urgencyPercent(order: FinanceQueueOrder, now: Date): number {
  return Math.round(Math.min(1, waitedDays(order, now) / 10) * 100);
}

export type QueueTotals = {
  count: number;
  late: number;
  board: number;
  excessCents: number;
  oldest: FinanceQueueOrder | null;
};

/** The figures of the strip above the queue. */
export function queueTotals(
  orders: readonly FinanceQueueOrder[],
  now: Date,
): QueueTotals {
  let oldest: FinanceQueueOrder | null = null;
  let late = 0;
  let board = 0;
  let excessCents = 0;
  for (const order of orders) {
    if (isLate(order, now)) late += 1;
    if (!order.withinApprovalCeiling) board += 1;
    excessCents += Math.max(0, order.exceedsCents);
    if (oldest === null || waitedMs(order, now) > waitedMs(oldest, now))
      oldest = order;
  }
  return { count: orders.length, late, board, excessCents, oldest };
}

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function filterQueue(
  orders: readonly FinanceQueueOrder[],
  filter: QueueFilter,
  search: string,
  now: Date,
): FinanceQueueOrder[] {
  const needle = fold(search.trim());
  return orders.filter((order) => {
    if (filter === "within" && !order.withinApprovalCeiling) return false;
    if (filter === "board" && order.withinApprovalCeiling) return false;
    if (filter === "late" && !isLate(order, now)) return false;
    if (needle === "") return true;
    return fold(
      `${order.customer.companyName} ${order.customer.code} ${order.seller}`,
    ).includes(needle);
  });
}

/** A new array. "oldest" is the server order, which is oldest first. */
export function sortQueue(
  orders: readonly FinanceQueueOrder[],
  sort: QueueSort,
): FinanceQueueOrder[] {
  const time = (order: FinanceQueueOrder) =>
    parseAbsolute(orderTimestampSchema.parse(order.forwardedAt));
  const sorted = [...orders];
  if (sort === "newest") sorted.sort((a, b) => time(b) - time(a));
  else if (sort === "excess")
    sorted.sort((a, b) => b.exceedsCents - a.exceedsCents);
  return sorted;
}
