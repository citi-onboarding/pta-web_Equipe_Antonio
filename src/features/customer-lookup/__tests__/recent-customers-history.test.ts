import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import {
  RECENT_CUSTOMERS_LIMIT,
  addToRecentHistory,
  mergeRecentCustomers,
  recentHistoryQueryKey,
  recordRecentCustomer,
} from "../lib/recent-customers-history";
import { customerRecordSchema } from "../types/customer-lookup";
import type { CustomerListItem } from "../types/customer-lookup";
import {
  customerListItemFixture,
  customerRecordFixture,
} from "./customer-fixtures";

function item(code: string): CustomerListItem {
  return {
    ...customerListItemFixture(),
    status: "ATIVO",
    code,
    companyName: `Cliente ${code}`,
  };
}

describe("recent customers history", () => {
  it("puts the opened customer first and moves a repeated one up", () => {
    const list = ["A", "B", "C"].map(item);
    expect(addToRecentHistory(list, item("C")).map((c) => c.code)).toEqual([
      "C",
      "A",
      "B",
    ]);
    expect(addToRecentHistory(list, item("D")).map((c) => c.code)).toEqual([
      "D",
      "A",
      "B",
      "C",
    ]);
  });

  it("drops the oldest once six customers are kept", () => {
    let list: CustomerListItem[] = [];
    for (const code of ["1", "2", "3", "4", "5", "6", "7"])
      list = addToRecentHistory(list, item(code));
    expect(list).toHaveLength(RECENT_CUSTOMERS_LIMIT);
    expect(list.map((c) => c.code)).toEqual(["7", "6", "5", "4", "3", "2"]);
  });

  it("fills the list with the server's recent customers after the opened ones", () => {
    const merged = mergeRecentCustomers(
      [item("A"), item("B")],
      ["B", "C", "D", "E", "F", "G"].map(item),
    );
    expect(merged.map((c) => c.code)).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  it("keeps one history per user in memory and nothing in browser storage", () => {
    const queryClient = new QueryClient();
    const record = customerRecordSchema.parse(customerRecordFixture());
    recordRecentCustomer(queryClient, "user-1", record);
    expect(
      queryClient
        .getQueryData<CustomerListItem[]>(recentHistoryQueryKey("user-1"))
        ?.map((c) => c.code),
    ).toEqual([record.code]);
    expect(
      queryClient.getQueryData(recentHistoryQueryKey("user-2")),
    ).toBeUndefined();
    expect(Object.keys(localStorage)).toEqual([]);
    queryClient.clear();
    expect(
      queryClient.getQueryData(recentHistoryQueryKey("user-1")),
    ).toBeUndefined();
  });
});
