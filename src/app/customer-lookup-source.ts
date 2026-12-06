import { useContext, useMemo } from "react";

import {
  createApiCustomerLookupSource,
  createExampleCustomerLookupSource,
} from "@/features/customer-lookup/api/customer-lookup-source";
import type { CustomerLookupSource } from "@/features/customer-lookup/api/customer-lookup-source";
import { env } from "@/shared/lib/env/env";

import type { PortalRole } from "./navigation";
import { PortalClientsContext } from "./session/portal-clients";

export function useCustomerLookupSource(
  role: PortalRole,
  forcedKind?: CustomerLookupSource["kind"],
): CustomerLookupSource {
  const kind =
    forcedKind ??
    (role === "SELLER" && env.VITE_ORDERS_SOURCE === "api"
      ? "api"
      : env.VITE_CUSTOMER_LOOKUP_SOURCE);
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") return createExampleCustomerLookupSource(role);
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiCustomerLookupSource(clients.protectedClient);
  }, [clients, kind, role]);
}
