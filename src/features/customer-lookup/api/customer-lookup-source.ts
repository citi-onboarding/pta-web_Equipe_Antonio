import type { ApiClient } from "@/shared/lib/api/create-client";

import type {
  CustomerRecord,
  CustomerSearchResult,
} from "../types/customer-lookup";
import { getCustomer } from "./get-customer";
import { searchCustomers } from "./search-customers";

export type CustomerLookupRole = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";

export type CustomerLookupSource = {
  kind: "api" | "example";
  searchCustomers(
    search: string,
    signal?: AbortSignal,
  ): Promise<CustomerSearchResult>;
  getCustomer(code: string, signal?: AbortSignal): Promise<CustomerRecord>;
};

export function createApiCustomerLookupSource(
  client: ApiClient,
): CustomerLookupSource {
  return {
    kind: "api",
    searchCustomers: (search, signal) =>
      searchCustomers(client, search, signal),
    getCustomer: (code, signal) => getCustomer(client, code, signal),
  };
}

export function createExampleCustomerLookupSource(
  role: CustomerLookupRole,
  now: () => number = Date.now,
): CustomerLookupSource {
  void role;
  void now;
  return {
    kind: "example",
    searchCustomers: () =>
      Promise.reject(new Error("Example customer search is not implemented.")),
    getCustomer: () =>
      Promise.reject(new Error("Example customer record is not implemented.")),
  };
}
