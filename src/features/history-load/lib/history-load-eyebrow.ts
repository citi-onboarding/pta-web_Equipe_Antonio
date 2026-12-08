import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";

import type { HistoryLoadReport } from "../types/history-load";

/** The page's eyebrow: when the latest load finished, once there is one. */
export function historyLoadEyebrow(report: HistoryLoadReport | undefined) {
  if (!report?.run) return "Administração";
  const finishedAt = report.run.endedAt ?? report.run.startedAt;
  return `Administração · última carga em ${formatRecifeDateTime(parseAbsolute(finishedAt))}`;
}
