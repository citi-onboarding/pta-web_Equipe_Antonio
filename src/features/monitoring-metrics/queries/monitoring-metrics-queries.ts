import { queryOptions } from "@tanstack/react-query";

import type { MonitoringMetricsSource } from "../api/monitoring-metrics-source";
import type { MonitoringPeriod } from "../types/monitoring-metrics";

/** Both months are in the key, so a late answer never lands on another period. */
export function monitoringMetricsQueryOptions(
  source: MonitoringMetricsSource,
  period?: MonitoringPeriod,
) {
  return queryOptions({
    queryKey: [
      "monitoring-metrics",
      source.kind,
      period?.from ?? "default",
      period?.to ?? "default",
    ],
    queryFn: () => source.getMetrics(period),
    // The retry button asks again; a refusal or a bad period never changes.
    retry: false,
  });
}
