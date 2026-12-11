import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import type { OrderSource } from "../api/order-source";
import {
  CUSTOMER_SEARCH_GROUP_SIZE as group,
  CUSTOMER_SEARCH_PAGE_SIZE as pageSize,
  customerSearchGroup,
  customerSearchGroupCount,
  customerSearchNeedsMore,
  customerSearchRows,
  mergeCustomersOrders,
} from "../lib/customers-orders";
import { customersOrdersQueryOptions } from "../queries/order-queries";
import type { OrderSummary } from "../types/order";

function order(id: string, createdAt: string, code = "C0001"): OrderSummary {
  return {
    id,
    customer: { code, companyName: `Cliente ${code}` },
    seller: "V001",
    createdAt,
    totalCents: 1000,
    status: "SENT",
    erpOrderNumber: null,
  };
}

// Two full groups and one customer more.
const codes = Array.from(
  { length: 2 * group + 1 },
  (_, index) => `C${String(index + 1).padStart(4, "0")}`,
);

function sourceListing() {
  const listOrders = vi.fn<OrderSource["listOrders"]>(async (filters) => ({
    orders: [order(`id-${filters.customer}`, "2026-12-01T10:00:00.000Z")],
    page: 1,
    totalPages: 1,
  }));
  return {
    source: { kind: "api", listOrders } as unknown as OrderSource,
    listOrders,
  };
}

describe("mergeCustomersOrders", () => {
  it("orders rows as the server does: newest first, then the larger id", () => {
    const older = order("a", "2026-12-01T10:00:00.000Z");
    const tieLow = order("b", "2026-12-02T10:00:00.000Z", "C0002");
    const tieHigh = order("c", "2026-12-02T10:00:00.000Z", "C0003");
    const merged = mergeCustomersOrders([
      { orders: [older], page: 1, totalPages: 1 },
      { orders: [tieLow], page: 1, totalPages: 1 },
      { orders: [tieHigh], page: 1, totalPages: 1 },
    ]);
    expect(merged.orders.map(({ id }) => id)).toEqual(["c", "b", "a"]);
    expect(merged.hasMorePages).toBe(false);
  });

  it("keeps one row per order and says when a customer has more pages", () => {
    const row = order("a", "2026-12-01T10:00:00.000Z");
    const merged = mergeCustomersOrders([
      { orders: [row], page: 1, totalPages: 2 },
      { orders: [row], page: 1, totalPages: 1 },
      { orders: [], page: 1, totalPages: 0 },
    ]);
    expect(merged.orders).toEqual([row]);
    expect(merged.hasMorePages).toBe(true);
  });
});

function page(orders: OrderSummary[], hasMorePages = false) {
  return { orders, hasMorePages };
}

/** `count` orders, one a day back from `day`, newest first. */
function days(prefix: string, day: number, count: number) {
  return Array.from({ length: count }, (_, index) =>
    order(
      `${prefix}-${index}`,
      `2026-11-${String(day - index).padStart(2, "0")}T10:00:00.000Z`,
    ),
  );
}

describe("customer search pages", () => {
  it("reads three customers per group and shows fifteen orders per page", () => {
    expect(group).toBe(3);
    expect(pageSize).toBe(15);
  });

  it("counts the groups the customers found make", () => {
    expect(customerSearchGroupCount(0)).toBe(0);
    expect(customerSearchGroupCount(1)).toBe(1);
    expect(customerSearchGroupCount(group)).toBe(1);
    expect(customerSearchGroupCount(group + 1)).toBe(2);
    expect(customerSearchGroupCount(20)).toBe(7);
  });

  it("holds the customers of its group and none out of range", () => {
    expect(customerSearchGroup(codes, 0)).toEqual(codes.slice(0, group));
    expect(customerSearchGroup(codes, 1)).toEqual(
      codes.slice(group, 2 * group),
    );
    expect(customerSearchGroup(codes, 2)).toEqual(codes.slice(2 * group));
    expect(customerSearchGroup(codes, 3)).toEqual([]);
    expect(customerSearchGroup(codes, -1)).toEqual([]);
    expect(customerSearchGroup(codes, 0.5)).toEqual([]);
  });

  it("waits for one order past the page until every group is read", () => {
    expect(customerSearchNeedsMore(0, 1, false)).toBe(true);
    expect(customerSearchNeedsMore(pageSize, 1, false)).toBe(true);
    expect(customerSearchNeedsMore(pageSize + 1, 1, false)).toBe(false);
    expect(customerSearchNeedsMore(2 * pageSize, 2, false)).toBe(true);
    expect(customerSearchNeedsMore(0, 1, true)).toBe(false);
    expect(customerSearchNeedsMore(3, 2, true)).toBe(false);
  });
});

describe("customerSearchRows", () => {
  it("sorts the first group newest first", () => {
    const [newer, older] = days("a", 20, 2);
    expect(
      customerSearchRows([page([older!, newer!])]).orders.map(({ id }) => id),
    ).toEqual(["a-0", "a-1"]);
  });

  it("keeps the full pages read before and sorts a new group after them", () => {
    // Seventeen orders: one full page and two more. The next group brings
    // newer orders: the full page stays, the rest is sorted with them.
    const firstGroup = days("a", 25, 17);
    const newer = days("b", 30, 2);
    const rows = customerSearchRows([page(firstGroup), page(newer, true)]);
    expect(rows.orders.map(({ id }) => id)).toEqual([
      ...firstGroup.slice(0, pageSize).map(({ id }) => id),
      "b-0",
      "b-1",
      "a-15",
      "a-16",
    ]);
    expect(rows.hasMorePages).toBe(true);
  });

  it("sorts every row together while no page is full", () => {
    const rows = customerSearchRows([
      page(days("a", 20, 3)),
      page(days("b", 30, 2)),
    ]);
    expect(rows.orders.map(({ id }) => id)).toEqual([
      "b-0",
      "b-1",
      "a-0",
      "a-1",
      "a-2",
    ]);
    expect(rows.hasMorePages).toBe(false);
  });

  it("keeps one row per order", () => {
    const [row] = days("a", 20, 1);
    expect(customerSearchRows([page([row!]), page([row!])]).orders).toEqual([
      row,
    ]);
  });
});

describe("customersOrdersQueryOptions", () => {
  it("reads one group of customers at a time, first page only", async () => {
    const { source, listOrders } = sourceListing();
    const cache = new QueryClient();
    const options = customersOrdersQueryOptions(source, codes, {
      status: "SENT",
    });
    const observer = new InfiniteQueryObserver(cache, options);
    await observer.refetch();
    const asked = () => listOrders.mock.calls.map(([filters]) => filters);
    expect(asked()).toEqual(
      codes
        .slice(0, group)
        .map((customer) => ({ customer, status: "SENT", page: 1 })),
    );
    expect(observer.getCurrentResult().hasNextPage).toBe(true);

    await observer.fetchNextPage();
    await observer.fetchNextPage();
    expect(asked()).toEqual(
      codes.map((customer) => ({ customer, status: "SENT", page: 1 })),
    );
    const result = observer.getCurrentResult();
    expect(result.data?.pages).toHaveLength(3);
    expect(result.data?.pages[2]?.orders).toHaveLength(1);
    expect(result.hasNextPage).toBe(false);
  });

  it("keys each search and each visit to the page apart", () => {
    const { source } = sourceListing();
    const key = (
      filters: Parameters<typeof customersOrdersQueryOptions>[2],
      openedAt?: number,
      found = codes,
    ) => customersOrdersQueryOptions(source, found, filters, openedAt).queryKey;
    expect(key({})).toEqual(key({}));
    expect(key({})).not.toEqual(key({ status: "SENT" }));
    expect(key({})).not.toEqual(key({ seller: "V001" }));
    expect(key({})).not.toEqual(key({}, 1));
    expect(key({})).not.toEqual(key({}, 0, codes.slice(1)));
    expect(customersOrdersQueryOptions(source, codes, {}).staleTime).toBe(
      60_000,
    );
  });
});
