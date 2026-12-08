import { useId } from "react";

import { formatRecifeDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";
import { DataTable, type DataTableColumn } from "@/shared/ui/data-table";
import { StatusChip } from "@/shared/ui/status-chip";

import {
  describeFailureKind,
  runKindLabels,
  runResultPresentation,
  savedRecordsLabel,
} from "../lib/run-labels";
import type { ErpSyncRunRecord } from "../types/erp-sync-run";

// What the list says when it has no rows: loading, empty or failed.
const stateClass =
  "border-line bg-surface-raised shadow-card rounded-lg border p-4 sm:p-6";

const columns: readonly DataTableColumn<ErpSyncRunRecord>[] = [
  { header: "Execução", cell: (run) => runKindLabels[run.kind] },
  { header: "Início", cell: (run) => formatRecifeDateTime(run.startedAt) },
  {
    header: "Resultado",
    cell: (run) => {
      const result = runResultPresentation[run.result];
      return <StatusChip tone={result.tone} label={result.label} />;
    },
  },
  {
    header: "Registros",
    cell: (run) => (
      <>
        <span className="block">
          {savedRecordsLabel(run.recordsSaved.total)}
        </span>
        {run.failureKind !== null ? (
          <span className="text-ink-muted text-caption block">
            {describeFailureKind(run.failureKind)}
          </span>
        ) : null}
      </>
    ),
  },
];

// A run that did not finish well is the one an administrator looks into.
function needsAttention(run: ErpSyncRunRecord) {
  return run.result === "failed" || run.result === "interrupted";
}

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
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-4">
      {/* The board shows the table without a title; readers still get one. */}
      <h2 id={titleId} className="sr-only">
        Últimas execuções
      </h2>
      {failed ? (
        <div
          role="alert"
          className={`${stateClass} grid justify-items-start gap-3`}
        >
          <p>Não foi possível carregar as execuções.</p>
          <Button variant="secondary" onClick={onRetry}>
            Tentar novamente
          </Button>
        </div>
      ) : loading || runs === undefined ? (
        <p
          role="status"
          className={`${stateClass} ui-loading-status text-ink-muted`}
        >
          Carregando…
        </p>
      ) : runs.length === 0 ? (
        <p className={stateClass}>Nenhuma execução registrada.</p>
      ) : (
        <DataTable
          label="Últimas execuções"
          columns={columns}
          rows={runs}
          rowKey={(run) => run.id}
          needsAttention={needsAttention}
        />
      )}
    </section>
  );
}
