import { useContext, useMemo } from "react";

import {
  createApiMonitoringMetricsSource,
  createExampleMonitoringMetricsSource,
} from "@/features/monitoring-metrics/api/monitoring-metrics-source";
import type { MonitoringMetricsSource } from "@/features/monitoring-metrics/api/monitoring-metrics-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleMonitoringMetricsSource();

/**
 * The metrics source, chosen at build time by VITE_SALES_DASHBOARD_SOURCE, as
 * the dashboard's is. A failure with the API never falls back to samples.
 */
export function useMonitoringMetricsSource(): MonitoringMetricsSource {
  const kind = env.VITE_SALES_DASHBOARD_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") {
      return exampleSource;
    }
    if (!clients) {
      throw new Error("Portal API clients are missing.");
    }
    return createApiMonitoringMetricsSource(clients.protectedClient);
  }, [clients, kind]);
}
