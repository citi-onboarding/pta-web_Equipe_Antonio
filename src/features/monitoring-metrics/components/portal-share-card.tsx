import { Card } from "@/shared/ui/card";

import { formatShare, reasonText } from "../lib/metric-format";
import type { MonitoringMonth } from "../types/monitoring-metrics";

type PortalShareCardProps = {
  share: MonitoringMonth["portalShare"];
  /** `measuredSince.erpOrderCount`, for the reason text. */
  erpCountSince: string | null;
};

/** The portal share exactly as the server sends it; nothing is computed here. */
export function PortalShareCard({
  share,
  erpCountSince,
}: PortalShareCardProps) {
  return (
    <Card title="Pedidos pelo portal" headingLevel={3}>
      {share === null ? (
        <p className="text-ink-muted">Sem pedidos neste mês.</p>
      ) : share.shareBasisPoints === null ? (
        <div className="flex flex-col gap-2">
          <p className="font-display text-figure font-bold">Indisponível</p>
          {share.reason ? (
            <p className="text-ink-muted text-sm">
              {reasonText(share.reason, erpCountSince)}
            </p>
          ) : null}
          <p className="text-sm tabular-nums">
            {`${share.portalOrders} pedidos do portal`}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="font-display text-figure font-bold tabular-nums">
            {formatShare(share.shareBasisPoints)}
          </p>
          <p className="text-ink-muted text-sm tabular-nums">
            {`${share.portalOrders} de ${share.erpOrders} pedidos do ERP`}
          </p>
        </div>
      )}
    </Card>
  );
}
