import {
  formatRecifeDateTime,
  formatRecifeHour,
  parseAbsolute,
} from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";

import type { RefreshOutcome } from "../queries/use-refresh-customer";

function outcomeText(
  outcome: RefreshOutcome | undefined,
  dataTime: string | null,
) {
  switch (outcome?.kind) {
    case undefined:
      return "";
    case "pending":
      return "Atualizando…";
    case "succeeded":
      return `Atualizado às ${formatRecifeHour(parseAbsolute(outcome.refreshedAt))}`;
    case "wait":
      return `Aguarde ${outcome.minutes} ${outcome.minutes === 1 ? "minuto" : "minutos"} para atualizar de novo`;
    case "failed":
      return dataTime
        ? `Não foi possível atualizar agora. Mostrando dados de ${dataTime}`
        : "Não foi possível atualizar agora.";
  }
}

export function CustomerDataFreshness({
  dataAsOf,
  outcome,
  onRefresh,
}: {
  dataAsOf: string | null;
  outcome: RefreshOutcome | undefined;
  /** Left out where the API refuses a refresh, as on a former seller's record. */
  onRefresh?: () => void;
}) {
  const dataTime = dataAsOf
    ? formatRecifeDateTime(parseAbsolute(dataAsOf))
    : null;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {onRefresh ? (
          <Button
            variant="secondary"
            size="sm"
            busy={outcome?.kind === "pending"}
            onClick={onRefresh}
          >
            Atualizar
          </Button>
        ) : null}
        {dataTime ? (
          <p className="text-ink-muted text-sm tabular-nums">
            Dados de {dataTime}
          </p>
        ) : null}
      </div>
      {/* Always mounted, so screen readers announce what appears in it. */}
      <p role="status" className="text-ink text-sm break-words">
        {outcomeText(outcome, dataTime)}
      </p>
    </div>
  );
}
