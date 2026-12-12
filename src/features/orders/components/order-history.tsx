import { formatRecifeDateTime, parseAbsolute } from "@/shared/lib/datetime";
import { Card } from "@/shared/ui/card";

import {
  orderHistoryRoleLabels,
  orderStatusPresentation,
} from "../lib/order-status";
import type { OrderStatusChange } from "../types/order";

export function OrderHistory({
  history,
}: {
  history: readonly OrderStatusChange[];
}) {
  return (
    <Card title="Histórico">
      {history.length === 0 ? (
        <p>Sem histórico.</p>
      ) : (
        <ol className="grid gap-3">
          {history.map(
            ({ fromStatus, toStatus, changedBy, changedAt, note }, index) => {
              const from = fromStatus
                ? `${orderStatusPresentation[fromStatus].label} → `
                : "";
              const who =
                changedBy.name ?? orderHistoryRoleLabels[changedBy.role];
              return (
                <li
                  key={`${changedAt}-${index}`}
                  className="border-azul border-l-2 pl-3 break-words"
                >
                  <p className="font-semibold">
                    {from}
                    {orderStatusPresentation[toStatus].label} · {who}
                  </p>
                  <p className="text-ink-muted text-sm">
                    <time className="tabular-nums" dateTime={changedAt}>
                      {formatRecifeDateTime(parseAbsolute(changedAt))}
                    </time>
                  </p>
                  {note?.trim() ? (
                    <p className="text-ink-muted">Observação: {note}</p>
                  ) : null}
                </li>
              );
            },
          )}
        </ol>
      )}
    </Card>
  );
}
