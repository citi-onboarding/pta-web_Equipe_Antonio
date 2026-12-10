import { formatRecifeTime, recifeDate } from "@/shared/lib/datetime";

import type { MonitoringMetrics } from "../types/monitoring-metrics";
import { monthLabel } from "./month-range";

function dayText(timestamp: number): string {
  const [year, month, day] = recifeDate(timestamp).split("-");
  return `${day}/${month}/${year}`;
}

/**
 * The line under the title: the period and when the figures were read, in
 * Recife time. A moment the server did not give is left out.
 */
export function periodSubtitle(metrics: MonitoringMetrics): string {
  const generated = Date.parse(metrics.generatedAt);
  const period =
    metrics.from === metrics.to
      ? monthLabel(metrics.from)
      : `${monthLabel(metrics.from)} a ${monthLabel(metrics.to)}`;
  const parts = [
    `Período: ${period}`,
    `Consulta às ${formatRecifeTime(generated)} de ${dayText(generated)}`,
  ];
  if (metrics.erpCountedThrough !== null) {
    const counted = Date.parse(metrics.erpCountedThrough);
    parts.push(
      `ERP contado até ${dayText(counted)} ${formatRecifeTime(counted)}`,
    );
  }
  if (metrics.lastErpSyncAt !== null) {
    const synced = Date.parse(metrics.lastErpSyncAt);
    parts.push(
      `Última sincronização ${dayText(synced)} ${formatRecifeTime(synced)}`,
    );
  }
  return parts.join(" · ");
}
