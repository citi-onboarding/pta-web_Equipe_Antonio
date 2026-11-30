import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import { normalizeSearch } from "../lib/normalize-search";
import { customerSearchResultSchema } from "../types/customer-lookup";
import type {
  CustomerRecord,
  CustomerSearchResult,
} from "../types/customer-lookup";
import { getCustomer } from "./get-customer";
import { searchCustomers } from "./search-customers";
import { EXAMPLE_SELLER, getExampleCustomers } from "./example-customers";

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
  return {
    kind: "example",
    async searchCustomers(search, signal) {
      signal?.throwIfAborted();
      const text = search.trim();
      if (text.length < 2 || text.length > 100) {
        throw new ApiError("Search must contain 2 to 100 characters.", {
          status: 400,
          url: "api/v1/customers",
          body: undefined,
        });
      }
      const normalized = normalizeSearch(text);
      const digits = text.replace(/\D/g, "");
      const numeric = /^[\d./\-\s]+$/.test(text) && digits.length > 0;
      const customers = getExampleCustomers(now())
        .filter(
          (customer) => role !== "SELLER" || customer.seller === EXAMPLE_SELLER,
        )
        .filter(
          (customer) =>
            normalizeSearch(customer.companyName).includes(normalized) ||
            normalizeSearch(customer.code).includes(normalized) ||
            (numeric && customer.cnpj.replace(/\D/g, "").includes(digits)),
        )
        .sort((left, right) =>
          left.companyName.localeCompare(right.companyName, "pt-BR"),
        )
        .slice(0, 20);
      return customerSearchResultSchema.parse({ customers });
    },
    async getCustomer(code, signal) {
      signal?.throwIfAborted();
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
      if (role === "SELLER" && customer.seller !== EXAMPLE_SELLER) {
        throw new ApiError("Customer is outside the seller portfolio.", {
          status: 403,
          url: `api/v1/customers/${encodeURIComponent(code)}`,
          body: undefined,
        });
      }
      return customer;
    },
  };
}
