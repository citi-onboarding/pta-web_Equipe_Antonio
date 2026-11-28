import type { ApiClient } from "@/shared/lib/api/create-client";
import { formatRecifeDateTime } from "@/shared/lib/datetime";

import { useErpSyncStatus } from "../queries/use-erp-sync-status";
import { useSyncStaleness } from "../queries/use-sync-staleness";

const unavailable = "Não foi possível consultar a sincronização do ERP";

export function ErpSyncStatusBadge({ client }: { client: ApiClient }) {
  const { timestamp, isPending, hasError } = useErpSyncStatus(client);
  const stale = useSyncStaleness(timestamp);
  let label = "Nenhuma sincronização do ERP concluída";

  if (timestamp !== null) {
    const prefix = stale ? "Dados do ERP de" : "Atualizado em";
    label = `${prefix} ${formatRecifeDateTime(timestamp)}`;
  } else if (isPending) {
    label = "Consultando sincronização do ERP…";
  } else if (hasError) {
    label = unavailable;
  }

  const tone = stale ? "bg-warn-bg text-warn font-medium" : "text-foreground";

  return (
    <div
      role="status"
      className={`inline-flex max-w-full flex-wrap items-center gap-x-1.5 rounded-full px-3 py-1 text-sm ${tone}`}
    >
      {stale && <span aria-hidden="true">⚠</span>}
      <span>{label}</span>
      {hasError && timestamp !== null && <span>{unavailable}</span>}
    </div>
  );
}
