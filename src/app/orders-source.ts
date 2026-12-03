import { useContext, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  createApiOrderSource,
  createExampleOrderSource,
} from "@/features/orders/api/order-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

export function useOrdersSource() {
  const cache = useQueryClient();
  const clients = useContext(PortalClientsContext);
  const kind = env.VITE_ORDERS_SOURCE;
  return useMemo(() => {
    if (kind === "example") return createExampleOrderSource(cache);
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiOrderSource(clients.protectedClient);
  }, [cache, clients, kind]);
}
