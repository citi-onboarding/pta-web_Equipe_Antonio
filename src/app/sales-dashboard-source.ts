import { useContext, useMemo } from "react";

import {
  createApiSalesDashboardSource,
  createExampleSalesDashboardSource,
} from "@/features/sales-dashboard/api/sales-dashboard-source";
import type { SalesDashboardSource } from "@/features/sales-dashboard/api/sales-dashboard-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleSalesDashboardSource();

/**
 * The dashboard's data source, chosen at build time by
 * VITE_SALES_DASHBOARD_SOURCE. Real figures go through the protected client,
 * which sends the session token; a failure there never falls back to samples.
 */
export function useSalesDashboardSource(): SalesDashboardSource {
  const kind = env.VITE_SALES_DASHBOARD_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") {
      return exampleSource;
    }
    if (!clients) {
      throw new Error("Portal API clients are missing.");
    }
    return createApiSalesDashboardSource(clients.protectedClient);
  }, [clients, kind]);
}
