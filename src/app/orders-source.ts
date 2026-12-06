import { useContext, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "@/features/orders/api/order-source";
import { env } from "@/shared/lib/env/env";

import type { PortalRole } from "./navigation";
import { PortalClientsContext } from "./session/portal-clients";

/**
 * Whether the portal offers sending orders to the ERP. Sample orders always
 * demonstrate it, since nothing reaches the server; real orders need
 * VITE_ORDER_SUBMISSION=on, set only once the back-end writes to the ERP.
 * While it is off, sellers are told to keep using their usual channel.
 */
export function orderSubmissionEnabled(source: { kind: "example" | "api" }) {
  return source.kind === "example" || env.VITE_ORDER_SUBMISSION === "on";
}

export function useOrdersSource(role: PortalRole = "SELLER") {
  const cache = useQueryClient();
  const clients = useContext(PortalClientsContext);
  // Sample orders only go with sample customers, so a real customer code is
  // never turned into a demonstration draft.
  const kind =
    env.VITE_ORDERS_SOURCE === "example" &&
    env.VITE_CUSTOMER_LOOKUP_SOURCE === "example"
      ? "example"
      : "api";
  return useMemo(() => {
    if (kind === "example") return createExampleOrderSource(cache, role);
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiOrderSource(clients.protectedClient);
  }, [cache, clients, kind, role]);
}
