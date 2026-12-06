import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";

import { useCustomerLookupSource } from "./customer-lookup-source";
import { useOrdersSource } from "./orders-source";
import { PortalClientsContext } from "./session/portal-clients";

const modes = vi.hoisted(() => ({
  orders: "api" as "api" | "example",
  customers: "example" as "api" | "example",
}));
vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_ORDERS_SOURCE() {
        return modes.orders;
      },
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return modes.customers;
      },
    },
  };
});

const client = createApiClient({ baseUrl: "http://localhost:3001" });
const cache = new QueryClient();
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={cache}>
      <PortalClientsContext.Provider
        value={{ publicClient: client, protectedClient: client }}
      >
        {children}
      </PortalClientsContext.Provider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  modes.orders = "api";
  modes.customers = "example";
  cache.clear();
});

describe("seller order source coordination", () => {
  it("uses API customers when orders use API even if the customer setting is example", () => {
    const { result } = renderHook(
      () => ({
        customers: useCustomerLookupSource("SELLER"),
        orders: useOrdersSource(),
      }),
      { wrapper },
    );
    expect(result.current.customers.kind).toBe("api");
    expect(result.current.orders.kind).toBe("api");
  });

  it("uses examples only when both settings are example", () => {
    modes.orders = "example";
    const { result } = renderHook(
      () => ({
        customers: useCustomerLookupSource("SELLER"),
        orders: useOrdersSource(),
      }),
      { wrapper },
    );
    expect(result.current.customers.kind).toBe("example");
    expect(result.current.orders.kind).toBe("example");
  });

  it("never builds sample orders for API customers", () => {
    modes.orders = "example";
    modes.customers = "api";
    const { result } = renderHook(
      () => ({
        customers: useCustomerLookupSource("SELLER"),
        orders: useOrdersSource(),
      }),
      { wrapper },
    );
    expect(result.current.customers.kind).toBe("api");
    expect(result.current.orders.kind).toBe("api");
  });

  it("keeps manager customer samples independent of the seller order flow", () => {
    const { result } = renderHook(() => useCustomerLookupSource("MANAGER"), {
      wrapper,
    });
    expect(result.current.kind).toBe("example");
  });
});
