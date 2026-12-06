import { formatRecifeTime } from "@/shared/lib/datetime";

import type {
  ErpSyncRunOutcome,
  ErpSyncRunRecord,
} from "../types/erp-sync-run";

const failureReasons: Record<string, string> = {
  rate_limited: "o ERP limitou as consultas",
  unavailable: "o ERP está fora do ar",
  rejected_credentials: "o ERP recusou as credenciais do portal",
  timeout: "o ERP demorou demais para responder",
  invalid_payload: "o ERP enviou dados fora do formato",
  lease_lost: "outra execução assumiu a rodada",
};

/** A failure kind in Portuguese; an unknown code shows only when it is safe. */
export function describeFailureKind(kind: string | null): string {
  if (kind !== null && Object.hasOwn(failureReasons, kind))
    return failureReasons[kind];
  return kind !== null && /^[a-z0-9_]{1,40}$/.test(kind)
    ? `erro inesperado (código ${kind})`
    : "erro inesperado";
}

export type RunMessage = { text: string; problem: boolean };

export function describeRunOutcome(outcome: ErpSyncRunOutcome): RunMessage {
  switch (outcome.kind) {
    case "completed":
      return { text: "Sincronização concluída.", problem: false };
    case "interrupted":
      return {
        text: "Sincronização interrompida antes do fim. Os dados salvos até ali foram mantidos.",
        problem: true,
      };
    case "cooling_down":
      return {
        text:
          outcome.until === null
            ? "O ERP pediu uma pausa. Aguarde alguns minutos para sincronizar de novo."
            : `O ERP pediu uma pausa. Aguarde até ${formatRecifeTime(outcome.until)} para sincronizar de novo.`,
        problem: true,
      };
    case "already_running":
      return {
        text: "Já há uma sincronização em andamento. Aguarde ela terminar.",
        problem: true,
      };
    case "failed":
      return {
        text: `A sincronização falhou: ${describeFailureKind(outcome.failureKind)}. Tente novamente em alguns minutos.`,
        problem: true,
      };
    case "forbidden":
      return {
        text: "Você não tem permissão para sincronizar.",
        problem: true,
      };
    case "unavailable":
      return {
        text: "Não foi possível sincronizar agora. Tente novamente em instantes.",
        problem: true,
      };
  }
}

export const runKindLabels = {
  erp_sync: "Sincronização do ERP",
  history_load: "Carga do histórico",
} satisfies Record<ErpSyncRunRecord["kind"], string>;

export const runResultPresentation = {
  completed: { label: "Concluída", tone: "ok" },
  running: { label: "Em andamento", tone: "neutral" },
  interrupted: { label: "Interrompida", tone: "warn" },
  failed: { label: "Falhou", tone: "bad" },
} as const satisfies Record<
  ErpSyncRunRecord["result"],
  { label: string; tone: "ok" | "warn" | "bad" | "neutral" }
>;

export function savedRecordsLabel(total: number): string {
  return total === 1 ? "1 registro salvo" : `${total} registros salvos`;
}
