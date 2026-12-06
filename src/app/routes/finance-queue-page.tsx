import { useQuery } from "@tanstack/react-query";

import { FinanceQueueTable } from "@/features/orders/components/finance-queue-table";
import { financeQueueQueryOptions } from "@/features/orders/queries/finance-queries";
import { Button } from "@/shared/ui/button";
import { PageHeading } from "@/shared/ui/page-heading";

import { navigation, type PortalRole } from "../navigation";
import { useOrdersSource } from "../orders-source";

export function FinanceQueuePage({ role }: { role: PortalRole }) {
  const source = useOrdersSource(role);
  const queue = useQuery(financeQueueQueryOptions(source));
  const orders = queue.data?.orders;

  return (
    <div className="grid min-w-0 gap-4">
      <PageHeading title={navigation.financeQueue.label} />
      {queue.isError ? (
        <div role="alert" className="grid justify-items-start gap-3">
          <p>Não foi possível carregar a fila.</p>
          <Button variant="secondary" onClick={() => void queue.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : orders === undefined ? (
        <p role="status">Carregando a fila…</p>
      ) : (
        <>
          <Button
            variant="secondary"
            className="justify-self-start"
            busy={queue.isFetching}
            onClick={() => void queue.refetch()}
          >
            Atualizar
          </Button>
          {orders.length === 0 ? (
            <p role="status">Nenhum pedido aguardando o financeiro.</p>
          ) : (
            <FinanceQueueTable orders={orders} now={new Date()} />
          )}
        </>
      )}
    </div>
  );
}
