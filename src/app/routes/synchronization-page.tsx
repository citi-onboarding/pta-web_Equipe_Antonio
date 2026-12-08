import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import { runErpSync } from "@/features/erp-sync-status/api/run-erp-sync";
import { SyncNow } from "@/features/erp-sync-status/components/sync-now";
import { SyncRunsList } from "@/features/erp-sync-status/components/sync-runs-list";
import { describeRunOutcome } from "@/features/erp-sync-status/lib/run-labels";
import {
  erpSyncRunsQueryKey,
  erpSyncRunsQueryOptions,
} from "@/features/erp-sync-status/queries/erp-sync-runs-query";
import { erpSyncStatusQueryKey } from "@/features/erp-sync-status/queries/use-erp-sync-status";
import type { ErpSyncRunOutcome } from "@/features/erp-sync-status/types/erp-sync-run";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation } from "../navigation";
import { usePortalClients } from "../session/portal-clients";

export function SynchronizationPage() {
  const { protectedClient } = usePortalClients();
  const cache = useQueryClient();
  const runs = useQuery(erpSyncRunsQueryOptions(protectedClient));
  const running = useRef(false);
  const run = useMutation<ErpSyncRunOutcome, Error, void>({
    // A round must never be sent twice by itself.
    networkMode: "always",
    retry: false,
    mutationFn: () => runErpSync(protectedClient),
    onSettled: () => {
      running.current = false;
      // Whatever the answer, the badge and the history show what happened.
      void cache.invalidateQueries({ queryKey: erpSyncStatusQueryKey });
      void cache.invalidateQueries({ queryKey: erpSyncRunsQueryKey });
    },
  });
  const outcome: ErpSyncRunOutcome | null = run.isPending
    ? null
    : run.isError
      ? { kind: "unavailable" }
      : (run.data ?? null);

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading
        eyebrow="Administração · ERP"
        title={navigation.synchronization.label}
        subtitle="Rode uma sincronização com o ERP e confira as 10 últimas execuções."
      />
      <SyncNow
        running={run.isPending}
        message={outcome ? describeRunOutcome(outcome) : null}
        onRun={() => {
          if (running.current) return;
          running.current = true;
          run.mutate();
        }}
      />
      <SyncRunsList
        runs={runs.isError ? undefined : runs.data?.items}
        loading={runs.isPending}
        failed={runs.isError}
        onRetry={() => void runs.refetch()}
      />
    </div>
  );
}
