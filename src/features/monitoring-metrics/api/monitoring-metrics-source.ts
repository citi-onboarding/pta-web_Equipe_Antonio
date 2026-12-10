import type { ApiClient } from "@/shared/lib/api/create-client";

import { getExampleMonitoringMetrics } from "../lib/example-monitoring-metrics";
import type {
  MonitoringMetrics,
  MonitoringPeriod,
} from "../types/monitoring-metrics";
import { getMonitoringMetrics } from "./get-monitoring-metrics";

/** Where the metrics come from (VITE_MONITORING_METRICS_SOURCE). */
export type MonitoringMetricsSourceKind = "example" | "api";

export type MonitoringMetricsSource = {
  kind: MonitoringMetricsSourceKind;
  getMetrics(period?: MonitoringPeriod): Promise<MonitoringMetrics>;
};

/** Real figures from the portal API, sent with the client's session token. */
export function createApiMonitoringMetricsSource(
  client: ApiClient,
): MonitoringMetricsSource {
  return {
    kind: "api",
    getMetrics: (period) => getMonitoringMetrics(client, period),
  };
}

/** Invented figures, shown with the sample-data notice. */
export function createExampleMonitoringMetricsSource(
  now: () => number = Date.now,
): MonitoringMetricsSource {
  return {
    kind: "example",
    getMetrics: (period) => getExampleMonitoringMetrics(period, now()),
  };
}
