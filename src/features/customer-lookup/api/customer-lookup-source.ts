import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import { matchesCustomerSearch } from "../lib/matches-customer-search";
import {
  customerRecordSchema,
  customerSearchResultSchema,
} from "../types/customer-lookup";
import type {
  CustomerRecord,
  CustomerSearchResult,
  RefreshedCustomerRecord,
} from "../types/customer-lookup";
import { getCustomer } from "./get-customer";
import { refreshCustomer } from "./refresh-customer";
import { searchCustomers } from "./search-customers";
import {
  EXAMPLE_SELLER,
  exampleTransferOn,
  getExampleCustomers,
  isFormerSellerExample,
} from "./example-customers";

export type CustomerLookupRole = "SELLER" | "MANAGER" | "FINANCE" | "ADMIN";

export type CustomerLookupSource = {
  kind: "api" | "example";
  searchCustomers(
    search: string,
    signal?: AbortSignal,
  ): Promise<CustomerSearchResult>;
  getCustomer(code: string, signal?: AbortSignal): Promise<CustomerRecord>;
  refreshCustomer(code: string): Promise<RefreshedCustomerRecord>;
};

export function createApiCustomerLookupSource(
  client: ApiClient,
): CustomerLookupSource {
  return {
    kind: "api",
    searchCustomers: (search, signal) =>
      searchCustomers(client, search, signal),
    getCustomer: (code, signal) => getCustomer(client, code, signal),
    refreshCustomer: (code) => refreshCustomer(client, code),
  };
}

export function createExampleCustomerLookupSource(
  role: CustomerLookupRole,
  now: () => number = Date.now,
): CustomerLookupSource {
  return {
    kind: "example",
    async searchCustomers(search, signal) {
      signal?.throwIfAborted();
      if (role === "ADMIN") {
        throw new ApiError("Customer access denied.", {
          status: 403,
          url: "api/v1/customers",
          body: undefined,
        });
      }
      const text = search.trim();
      if (text.length < 2 || text.length > 100) {
        throw new ApiError("Search must contain 2 to 100 characters.", {
          status: 400,
          url: "api/v1/customers",
          body: undefined,
        });
      }
      const customers = getExampleCustomers(now())
        .filter(
          (customer) =>
            role !== "SELLER" ||
            customer.seller === EXAMPLE_SELLER ||
            isFormerSellerExample(customer.code, EXAMPLE_SELLER),
        )
        .filter((customer) => matchesCustomerSearch(customer, text))
        .sort((left, right) =>
          left.companyName.localeCompare(right.companyName, "pt-BR"),
        )
        .slice(0, 20);
      return customerSearchResultSchema.parse({ customers });
    },
    async getCustomer(code, signal) {
      signal?.throwIfAborted();
      if (role === "ADMIN") {
        throw new ApiError("Customer access denied.", {
          status: 403,
          url: `api/v1/customers/${encodeURIComponent(code)}`,
          body: undefined,
        });
      }
      const customer = getExampleCustomers(now()).find(
        (record) => record.code === code,
      );
      if (!customer) {
        throw new ApiError("Customer not found.", {
          status: 404,
          url: `api/v1/customers/${encodeURIComponent(code)}`,
          body: undefined,
        });
      }
      if (
        role === "SELLER" &&
        customer.seller !== EXAMPLE_SELLER &&
        !isFormerSellerExample(customer.code, EXAMPLE_SELLER)
      ) {
        throw new ApiError("Customer is outside the seller portfolio.", {
          status: 403,
          url: `api/v1/customers/${encodeURIComponent(code)}`,
          body: undefined,
        });
      }
      if (
        role === "SELLER" &&
        isFormerSellerExample(customer.code, EXAMPLE_SELLER)
      ) {
        const transferOn = exampleTransferOn(now());
        return customerRecordSchema.parse({
          ...customer,
          access: "FORMER_SELLER",
          titles: customer.titles.filter(
            (title) => title.issuedOn < transferOn,
          ),
          creditLimitCents: null,
          openCents: null,
          overdueCents: null,
          availableCents: null,
          overdueReceivables: null,
          newOrder: null,
        });
      }
      return customer;
    },
    async refreshCustomer(code) {
      const time = now();
      const customer = getExampleCustomers(time).find(
        (record) => record.code === code,
      );
      // Like the server's refresh, and unlike the read, a customer outside the
      // portfolio is not found.
      if (
        !customer ||
        (role === "SELLER" && customer.seller !== EXAMPLE_SELLER)
      ) {
        throw new ApiError("Customer not found.", {
          status: 404,
          url: `api/v1/customers/${encodeURIComponent(code)}/refresh`,
          body: undefined,
        });
      }
      return { ...customer, refreshedAt: new Date(time).toISOString() };
    },
  };
}
