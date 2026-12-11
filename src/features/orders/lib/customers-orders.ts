import { parseAbsolute } from "@/shared/lib/datetime";

import type { OrderList, OrderSummary } from "../types/order";

/**
 * How many customers found by a name search are read together. Each one costs
 * a request to the orders list (its first page), and the server limits
 * requests per minute, so the search reads a small group of customers at a
 * time and the next group waits until a page of the search needs it.
 */
export const CUSTOMER_SEARCH_GROUP_SIZE = 3;

/** How many orders (rows) one page of a name search shows. */
export const CUSTOMER_SEARCH_PAGE_SIZE = 15;

/**
 * The most customers the server returns for a name search. A search that
 * reaches it may have left customers out.
 */
export const CUSTOMER_SEARCH_SERVER_LIMIT = 20;

/** How many groups the customers found by a name search make. */
export function customerSearchGroupCount(customerCount: number) {
  return Math.ceil(customerCount / CUSTOMER_SEARCH_GROUP_SIZE);
}

/**
 * The customers of one group of a name search, counted from 0: the first
 * `CUSTOMER_SEARCH_GROUP_SIZE` customers, then the next ones, and so on. A
 * group out of range holds none.
 */
export function customerSearchGroup<T>(customers: readonly T[], group: number) {
  if (!Number.isInteger(group) || group < 0) return [];
  const start = group * CUSTOMER_SEARCH_GROUP_SIZE;
  return customers.slice(start, start + CUSTOMER_SEARCH_GROUP_SIZE);
}

export type CustomersOrders = {
  orders: OrderSummary[];
  /** A customer has more orders than the first page brought. */
  hasMorePages: boolean;
};

/** Newest first, then by id, also newest first: the server's order. */
function byServerOrder(left: OrderSummary, right: OrderSummary) {
  const moment = parseAbsolute(right.createdAt) - parseAbsolute(left.createdAt);
  if (moment !== 0) return moment;
  if (left.id === right.id) return 0;
  return left.id < right.id ? 1 : -1;
}

/**
 * Joins the first page of each customer's orders in the order the server lists
 * them: newest first, then by id, also newest first.
 */
export function mergeCustomersOrders(
  lists: readonly OrderList[],
): CustomersOrders {
  const byId = new Map<string, OrderSummary>();
  for (const list of lists) {
    for (const order of list.orders) byId.set(order.id, order);
  }
  return {
    orders: [...byId.values()].sort(byServerOrder),
    hasMorePages: lists.some((list) => list.totalPages > list.page),
  };
}

/**
 * The rows of a name search from the groups read so far, in the order they
 * were read.
 *
 * Each group is read only when the page being opened is not yet full, and a
 * page is shown only when it is full (or when every group has been read). So
 * every page already full when a group arrives may have been seen, and it
 * keeps its rows: the new group is sorted, newest first, together with the
 * rows after those full pages only. A page never changes when the person goes
 * back to it, at the cost of a later page holding an order newer than one on
 * an earlier page.
 */
export function customerSearchRows(
  groups: readonly CustomersOrders[],
): CustomersOrders {
  let orders: OrderSummary[] = [];
  const seen = new Set<string>();
  for (const group of groups) {
    const kept =
      Math.floor(orders.length / CUSTOMER_SEARCH_PAGE_SIZE) *
      CUSTOMER_SEARCH_PAGE_SIZE;
    const fresh = group.orders.filter((order) => !seen.has(order.id));
    for (const order of fresh) seen.add(order.id);
    orders = [
      ...orders.slice(0, kept),
      ...[...orders.slice(kept), ...fresh].sort(byServerOrder),
    ];
  }
  return {
    orders,
    hasMorePages: groups.some((group) => group.hasMorePages),
  };
}

/**
 * Whether page `page` of a name search can be shown from `loaded` rows, or a
 * further group must be read first. A page waits for one row past its end, so
 * the search knows whether there is a next page; once every group is read it
 * shows what there is.
 */
export function customerSearchNeedsMore(
  loaded: number,
  page: number,
  allRead: boolean,
) {
  return !allRead && loaded <= page * CUSTOMER_SEARCH_PAGE_SIZE;
}
