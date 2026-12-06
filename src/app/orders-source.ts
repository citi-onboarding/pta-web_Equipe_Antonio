import { useContext, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "@/features/orders/api/order-source";
import { env } from "@/shared/lib/env/env";

import type { PortalRole } from "./navigation";
import { PortalClientsContext } from "./session/portal-clients";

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
