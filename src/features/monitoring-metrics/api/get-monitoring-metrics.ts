import type { ApiClient } from "@/shared/lib/api/create-client";

import { monitoringMetricsSchema } from "../types/monitoring-metrics";
import type { MonitoringPeriod } from "../types/monitoring-metrics";

/** Without a period the server answers with the last closed month. */
export function getMonitoringMetrics(
  client: ApiClient,
  period?: MonitoringPeriod,
) {
  return client.request("api/v1/monitoring-metrics", {
    schema: monitoringMetricsSchema,
    params: period ? { from: period.from, to: period.to } : undefined,
  });
}
