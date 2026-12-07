import { formatRecifeDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

import {
  describeFailureKind,
  runKindLabels,
  runResultPresentation,
  savedRecordsLabel,
} from "../lib/run-labels";
import type { ErpSyncRunRecord } from "../types/erp-sync-run";

export function SyncRunsList({
  runs,
  loading,
  failed,
  onRetry,
}: {
  runs: ErpSyncRunRecord[] | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  return (
    <Card title="Últimas execuções">
      {failed ? (
        <div role="alert" className="grid justify-items-start gap-3">
          <p>Não foi possível carregar as execuções.</p>
          <Button variant="secondary" onClick={onRetry}>
            Tentar novamente
          </Button>
        </div>
      ) : loading || runs === undefined ? (
        <p role="status" className="ui-loading-status text-ink-muted">
          Carregando…
        </p>
      ) : runs.length === 0 ? (
        <p>Nenhuma execução registrada.</p>
      ) : (
        <ul className="grid gap-3">
          {runs.map((run) => {
            const result = runResultPresentation[run.result];
            return (
              <li
                key={run.id}
                className="ui-list-item border-line bg-surface flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-md border p-4"
              >
                <div className="grid min-w-0 gap-1">
                  <p className="font-semibold">{runKindLabels[run.kind]}</p>
                  <p className="text-ink-muted text-sm tabular-nums">
                    Início em {formatRecifeDateTime(run.startedAt)} ·{" "}
                    {savedRecordsLabel(run.recordsSaved.total)}
                  </p>
                  {run.failureKind !== null ? (
                    <p className="text-sm">
                      Motivo: {describeFailureKind(run.failureKind)}
                    </p>
                  ) : null}
                </div>
                <StatusChip tone={result.tone} label={result.label} />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
