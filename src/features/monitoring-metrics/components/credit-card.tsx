import { Card } from "@/shared/ui/card";

import type { MonitoringMonth } from "../types/monitoring-metrics";
import { Figure, NotMeasured } from "./metric-parts";

export function CreditCard({
  credit,
  measuredSince,
}: {
  credit: MonitoringMonth["credit"];
  measuredSince: string | null;
}) {
  return (
    <Card title="Crédito" headingLevel={3}>
      {credit === null ? (
        <NotMeasured since={measuredSince} />
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="flex flex-col gap-2">
            <Figure
              label="Barrados pelo limite de crédito"
              value={credit.blockedOrders}
            />
            <Figure label="Pedidos decididos" value={credit.decidedOrders} />
            <Figure
              label="Aprovados pelo financeiro"
              value={credit.decisions.approvedByFinance}
            />
            <Figure
              label="Recusados pelo financeiro"
              value={credit.decisions.rejectedByFinance}
            />
            <Figure
              label="Aprovados pela gerência"
              value={credit.decisions.approvedByManager}
            />
            <Figure
              label="Recusados pela gerência"
              value={credit.decisions.rejectedByManager}
            />
          </dl>
          <p className="text-ink-muted text-sm">
            Não conta pedidos recusados por título vencido ou cliente inativo:
            esses ficam em rascunho, sem registro.
          </p>
        </div>
      )}
    </Card>
  );
}
