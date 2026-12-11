import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  FinanceDecisionPanel,
  type DecisionKind,
} from "@/features/orders/components/finance-decision-panel";
import { FinanceQueueList } from "@/features/orders/components/finance-queue-list";
import { FinanceResultNotice } from "@/features/orders/components/finance-result-notice";
import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import { useFinanceDecisions } from "@/features/orders/queries/use-finance-decisions";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";
import { SampleNotice } from "@/shared/ui/sample-notice";

import { navigation, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

export function FinanceQueuePage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const queue = useQuery(financeQueueQueryOptions(source));
  const decisions = useFinanceDecisions(source);
  // One confirmation is open at a time on the page.
  const [panel, setPanel] = useState<{ id: string; kind: DecisionKind } | null>(
    null,
  );
  const result = useRef<HTMLDivElement>(null);
  const { outcome } = decisions;
  const orders = queue.data?.orders;
  const recoveringDecision =
    orders !== undefined && (outcome !== null || decisions.busy);
  const refreshQueue = () => void queue.refetch();

  // The row of a decision leaves the page: its result takes the focus.
  useEffect(() => {
    if (outcome) result.current?.focus();
  }, [outcome]);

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
          <Button
            variant="secondary"
            busy={queue.isFetching}
            onClick={refreshQueue}
          >
            {recoveringDecision ? "Atualizar" : "Tentar de novo"}
          </Button>
        </div>
      ) : orders === undefined ? (
        <p role="status" className="ui-loading-status text-ink-muted">
          Carregando a fila…
        </p>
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
              onClick={refreshQueue}
            >
              Atualizar
            </Button>
          </div>
          {orders.length === 0 ? (
            <p role="status">Nenhum pedido aguardando o financeiro.</p>
          ) : (
            <FinanceQueueList
              orders={orders}
              now={new Date()}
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
                        { id: order.id, customer, action: "reject", reason },
                        settled,
                      )
                    }
                  />
                );
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
