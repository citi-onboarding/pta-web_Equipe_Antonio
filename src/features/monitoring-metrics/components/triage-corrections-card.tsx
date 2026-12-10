import { Card } from "@/shared/ui/card";

import type { MonitoringMonth } from "../types/monitoring-metrics";
import { Figure, NotMeasured } from "./metric-parts";

function leftOutText(count: number) {
  return count === 1
    ? "1 contrato confirmado antes da medição não entra nos números de contrato."
    : `${count} contratos confirmados antes da medição não entram nos números de contrato.`;
}

function orderValue(value: number | null) {
  return value === null ? "Sem medição" : value;
}

export function TriageCorrectionsCard({
  triage,
  measuredSince,
}: {
  triage: MonitoringMonth["triageCorrections"];
  /** The earliest of the two sources, or null when neither was measured. */
  measuredSince: string | null;
}) {
  return (
    <Card title="Correções na triagem" headingLevel={3}>
      {triage === null ? (
        <NotMeasured since={measuredSince} />
      ) : (
        <div className="flex flex-col gap-3">
          <dl className="flex flex-col gap-2">
            <Figure
              label="Pedidos criados de PDF"
              value={orderValue(triage.orderDrafts)}
            />
            <Figure
              label="Campos de pedido extraídos"
              value={orderValue(triage.orderFieldsExtracted)}
            />
            <Figure
              label="Campos de pedido corrigidos"
              value={orderValue(triage.orderFieldsCorrected)}
            />
            <Figure
              label="Contratos conferidos"
              value={triage.contractsMeasured}
            />
            <Figure
              label="Campos de contrato propostos"
              value={triage.contractFieldsProposed}
            />
            <Figure
              label="Campos de contrato corrigidos"
              value={triage.contractFieldsCorrected}
            />
          </dl>
          {triage.contractsNotMeasured > 0 ? (
            <p className="text-ink-muted text-sm">
              {leftOutText(triage.contractsNotMeasured)}
            </p>
          ) : null}
        </div>
      )}
    </Card>
  );
}
