import type { ApiClient } from "@/shared/lib/api/create-client";
import {
  formatRecifeDateTime,
  formatRecifeDayMonth,
  formatRecifeTime,
  recifeDate,
} from "@/shared/lib/datetime";
import { useRecifeDate } from "@/shared/lib/use-recife-date";
import { Icon } from "@/shared/ui/icon";

import { useErpSyncStatus } from "../queries/use-erp-sync-status";

const unavailable = "Não foi possível consultar a sincronização do ERP";

function successLabel(timestamp: number, today: string) {
  const day =
    recifeDate(timestamp) === today
      ? "hoje"
      : `em ${formatRecifeDayMonth(timestamp)}`;
  return `ERP sincronizado ${day} às ${formatRecifeTime(timestamp)}`;
}

export function ErpSyncStatusBadge({
  client,
  syncIntervalMinutes,
}: {
  client: ApiClient;
  /** Defaults to `VITE_ERP_SYNC_INTERVAL_MINUTES`. */
  syncIntervalMinutes?: number;
}) {
  const { timestamp, isPending, hasError, overdue } = useErpSyncStatus(
    client,
    syncIntervalMinutes,
  );
  const today = useRecifeDate();
  let label = "Nenhuma sincronização do ERP concluída";

  if (timestamp !== null) {
    label = overdue
      ? `Dados do ERP de ${formatRecifeDateTime(timestamp)} · desatualizados`
      : successLabel(timestamp, today);
  } else if (isPending) {
    label = "Consultando sincronização do ERP…";
  } else if (hasError) {
    label = unavailable;
  }

  // A sentence break keeps the timestamp and the refresh error apart for screen readers.
  const text =
    hasError && timestamp !== null ? `${label}. ${unavailable}` : label;
  const upToDate = timestamp !== null && !overdue && !hasError;
  const tone = overdue
    ? "border-transparent bg-warn-bg text-warn font-medium"
    : "border-line text-ink";

  return (
    <div
      role="status"
      className={`text-caption inline-flex min-h-8.5 max-w-full items-center gap-x-2 rounded-full border px-3 py-1 ${tone}`}
    >
      {upToDate && <span aria-hidden="true" className="ui-live-dot" />}
      {overdue && <Icon name="alert" size={14} />}
      {/* One text run wraps beside the icon instead of pushing it onto its own line. */}
      <span className="min-w-0">{text}</span>
    </div>
  );
}
