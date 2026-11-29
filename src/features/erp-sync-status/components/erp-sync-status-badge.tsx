import type { ApiClient } from "@/shared/lib/api/create-client";
import { formatRecifeDateTime } from "@/shared/lib/datetime";

import { useErpSyncStatus } from "../queries/use-erp-sync-status";

const unavailable = "Não foi possível consultar a sincronização do ERP";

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
  let label = "Nenhuma sincronização do ERP concluída";

  if (timestamp !== null) {
    const prefix = overdue ? "Dados do ERP de" : "Atualizado em";
    label = `${prefix} ${formatRecifeDateTime(timestamp)}`;
  } else if (isPending) {
    label = "Consultando sincronização do ERP…";
  } else if (hasError) {
    label = unavailable;
  }

  const tone = overdue ? "bg-warn-bg text-warn font-medium" : "text-foreground";

  return (
    <div
      role="status"
      className={`inline-flex max-w-full flex-wrap items-center gap-x-1.5 rounded-full px-3 py-1 text-sm ${tone}`}
    >
      {overdue && <span aria-hidden="true">⚠</span>}
      <span>{label}</span>
      {hasError && timestamp !== null && <span>{unavailable}</span>}
    </div>
  );
}
