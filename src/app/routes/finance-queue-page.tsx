import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  FinanceDecisionPanel,
  type DecisionKind,
} from "@/features/orders/components/finance-decision-panel";
import { FinanceQueueList } from "@/features/orders/components/finance-queue-list";
import { FinanceQueueSummary } from "@/features/orders/components/finance-queue-summary";
import { FinanceQueueToolbar } from "@/features/orders/components/finance-queue-toolbar";
import type { FinanceQueueOrder } from "@/features/orders/types/finance";
import { FinanceResultNotice } from "@/features/orders/components/finance-result-notice";
import {
  filterQueue,
  isLate,
  queueTotals,
  sortQueue,
  type QueueFilter,
  type QueueSort,
} from "@/features/orders/lib/finance-queue-view";
import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import { useFinanceDecisions } from "@/features/orders/queries/use-finance-decisions";
import { Button } from "@/shared/ui/button";
import { Icon } from "@/shared/ui/icon";
import { PageHeading } from "@/shared/ui/page-heading";
import { SampleNotice } from "@/shared/ui/sample-notice";

import { navigation, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

const pageSize = 25;

function QueueSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-6">
      <div className="fq-summary">
        {[0, 1, 2, 3].map((key) => (
          <span key={key} className="fq-skeleton h-24" />
        ))}
      </div>
      {[0, 1].map((key) => (
        <span key={key} className="fq-skeleton h-64" />
      ))}
    </div>
  );
}

export function FinanceQueuePage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const queue = useQuery(financeQueueQueryOptions(source));
  const decisions = useFinanceDecisions(source);
  // One confirmation is open at a time on the page.
  const [panel, setPanel] = useState<{ id: string; kind: DecisionKind } | null>(
    null,
  );
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [sort, setSort] = useState<QueueSort>("oldest");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [decided, setDecided] = useState({ approved: 0, rejected: 0 });
  // Orders that just left the queue stay a moment, fading out.
  const [leaving, setLeaving] = useState<FinanceQueueOrder[]>([]);
  const result = useRef<HTMLDivElement>(null);
  const { outcome } = decisions;
  // Counts each finished decision once, as it appears.
  const [seen, setSeen] = useState(outcome);
  if (outcome !== seen) {
    setSeen(outcome);
    if (outcome && outcome.kind !== "failed") {
      const kind = outcome.kind;
      setDecided((count) =>
        kind === "approved"
          ? { ...count, approved: count.approved + 1 }
          : { ...count, rejected: count.rejected + 1 },
      );
    }
  }
  const orders = queue.data?.orders;
  const [previous, setPrevious] = useState(orders);
  if (orders !== previous) {
    setPrevious(orders);
    if (previous && orders) {
      const kept = new Set(orders.map((order) => order.id));
      const gone = previous.filter((order) => !kept.has(order.id));
      if (gone.length > 0) setLeaving((current) => [...current, ...gone]);
    }
  }
  useEffect(() => {
    if (leaving.length === 0) return;
    const timer = window.setTimeout(() => setLeaving([]), 380);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  // The row of a decision leaves the page: its result takes the focus.
  useEffect(() => {
    if (outcome) result.current?.focus();
  }, [outcome]);

  const now = new Date();
  const all = useMemo(() => orders ?? [], [orders]);
  const searched = filterQueue(all, "all", search, now);
  const counts: Record<QueueFilter, number> = {
    all: searched.length,
    within: searched.filter((order) => order.withinApprovalCeiling).length,
    board: searched.filter((order) => !order.withinApprovalCeiling).length,
    late: searched.filter((order) => isLate(order, now)).length,
  };
  const leavingIds = new Set(leaving.map((order) => order.id));
  const visible = sortQueue(
    filterQueue([...all, ...leaving], filter, search, now),
    sort,
  );
  const shown = visible.slice(0, limit);
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setLimit(pageSize);
    };

  return (
    <div className="grid min-w-0 gap-6">
      <PageHeading
        eyebrow="Crédito · pedidos acima do limite"
        title={navigation.financeQueue.label}
        subtitle="Pedidos que passaram do limite do cliente e esperam uma decisão, do mais antigo para o mais novo."
      />
      {source.kind === "example" ? (
        <SampleNotice>
          Dados de exemplo · estes pedidos não vêm do servidor.
        </SampleNotice>
      ) : null}
      <div
        ref={result}
        tabIndex={-1}
        className="border-line bg-surface-raised grid min-w-0 gap-4 rounded-lg border p-4 empty:hidden sm:p-6"
      >
        {outcome ? <FinanceResultNotice outcome={outcome} /> : null}
      </div>
      {queue.isError ? (
        <div role="alert" className="grid justify-items-start gap-3">
          <p>Não foi possível carregar a fila.</p>
          <Button variant="secondary" onClick={() => void queue.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : orders === undefined ? (
        <>
          <p role="status" className="ui-loading-status text-ink-muted">
            Carregando a fila…
          </p>
          <QueueSkeleton />
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {orders.length > 0 ? (
              <p className="text-ink-muted text-sm">
                {orders.length === 1
                  ? "1 pedido aguardando"
                  : `${orders.length} pedidos aguardando`}
              </p>
            ) : null}
            <Button
              variant="secondary"
              className="ms-auto"
              busy={queue.isFetching}
              onClick={() => void queue.refetch()}
            >
              Atualizar
            </Button>
          </div>
          {orders.length === 0 ? (
            <div className="fq-empty">
              <span className="fq-empty-icon" aria-hidden="true">
                <Icon name="check" size={24} />
              </span>
              <p
                role="status"
                className="font-display text-ink text-lg font-bold"
              >
                Nenhum pedido aguardando o financeiro.
              </p>
              <p className="text-ink-muted">
                Quando um vendedor encaminhar um pedido acima do limite, ele
                aparece aqui.
              </p>
            </div>
          ) : (
            <>
              <FinanceQueueSummary
                totals={queueTotals(all, now)}
                decided={decided}
                now={now}
              />
              <FinanceQueueToolbar
                filter={filter}
                sort={sort}
                search={search}
                counts={counts}
                shown={visible.length}
                total={all.length}
                onFilterChange={change(setFilter)}
                onClear={() => {
                  setFilter("all");
                  setSearch("");
                  setLimit(pageSize);
                }}
                onSortChange={change(setSort)}
                onSearchChange={change(setSearch)}
              />
              {visible.length === 0 ? (
                <div className="fq-empty">
                  <p
                    role="status"
                    className="font-display text-ink text-lg font-bold"
                  >
                    Nenhum pedido para estes filtros.
                  </p>
                  <p className="text-ink-muted text-sm">
                    Use “Limpar filtros” para ver a fila inteira.
                  </p>
                </div>
              ) : (
                <FinanceQueueList
                  orders={shown}
                  now={now}
                  leavingIds={leavingIds}
                  decision={(order) => {
                    const customer = order.customer.companyName;
                    const settled = () => setPanel(null);
                    return (
                      <FinanceDecisionPanel
                        customer={customer}
                        creditLimitCents={order.creditLimitCents}
                        totalCents={order.totalCents}
                        exceedsBasisPoints={order.exceedsBasisPoints}
                        withinCeiling={order.withinApprovalCeiling}
                        open={panel?.id === order.id ? panel.kind : null}
                        busy={decisions.busy}
                        onOpen={(kind) => setPanel({ id: order.id, kind })}
                        onCancel={settled}
                        onApprove={(authorizedBy) =>
                          decisions.decide(
                            {
                              id: order.id,
                              customer,
                              action: "approve",
                              authorizedBy: authorizedBy || undefined,
                            },
                            settled,
                          )
                        }
                        onReject={(reason) =>
                          decisions.decide(
                            {
                              id: order.id,
                              customer,
                              action: "reject",
                              reason,
                            },
                            settled,
                          )
                        }
                      />
                    );
                  }}
                />
              )}
              {visible.length > shown.length ? (
                <div className="grid justify-items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setLimit((current) => current + pageSize)}
                  >
                    {`Ver mais ${Math.min(pageSize, visible.length - shown.length)} pedidos`}
                  </Button>
                  <p className="text-ink-muted text-caption tabular-nums">
                    {`Mostrando ${shown.length} de ${visible.length}`}
                  </p>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}
