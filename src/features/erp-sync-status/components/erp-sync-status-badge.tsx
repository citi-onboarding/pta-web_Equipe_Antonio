import type { ApiClient } from "@/shared/lib/api/create-client";
import { formatRecifeDateTime } from "@/shared/lib/datetime";

import { useErpSyncStatus } from "../queries/use-erp-sync-status";

const unavailable = "Não foi possível consultar a sincronização do ERP";

/** Decorative warning sign, 14 px in the text color (StatusChip icon). */
function WarningIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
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
  let label = "Nenhuma sincronização do ERP concluída";

  if (timestamp !== null) {
    const formatted = formatRecifeDateTime(timestamp);
    label = overdue
      ? `Dados do ERP de ${formatted} · desatualizados`
      : `Atualizado em ${formatted}`;
  } else if (isPending) {
    label = "Consultando sincronização do ERP…";
  } else if (hasError) {
    label = unavailable;
  }

  // A sentence break keeps the timestamp and the refresh error apart for screen readers.
  const text =
    hasError && timestamp !== null ? `${label}. ${unavailable}` : label;
  const tone = overdue ? "bg-warn-bg text-warn font-medium" : "text-foreground";

  return (
    <div
      role="status"
      className={`inline-flex max-w-full items-center gap-x-1.5 rounded-full px-3 py-1 text-sm ${tone}`}
    >
      {overdue && <WarningIcon />}
      {/* One text run wraps beside the icon instead of pushing it onto its own line. */}
      <span className="min-w-0">{text}</span>
    </div>
  );
}
