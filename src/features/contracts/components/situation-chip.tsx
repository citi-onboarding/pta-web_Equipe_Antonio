import { formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import { StatusChip } from "@/shared/ui/status-chip";

import type { ContractSituation } from "../types/contracts";

const tones = {
  on_track: "ok",
  notify_by: "warn",
  notice_overdue: "bad",
  expired: "neutral",
  renewed_automatically: "neutral",
} as const satisfies Record<ContractSituation, string>;

function labelOf(situation: ContractSituation, noticeDeadline: CivilDate) {
  switch (situation) {
    case "on_track":
      return "Em dia";
    case "notify_by":
      return `Avisar até ${formatCivilDate(noticeDeadline)}`;
    case "notice_overdue":
      return "Prazo de aviso vencido";
    case "expired":
      return "Vencido";
    case "renewed_automatically":
      return "Renovado automaticamente";
  }
}

/**
 * The situation exactly as the server sent it (RN-11 is applied on the
 * server); only the label is built here.
 */
export function SituationChip({
  situation,
  noticeDeadline,
}: {
  situation: ContractSituation;
  noticeDeadline: CivilDate;
}) {
  return (
    <StatusChip
      tone={tones[situation]}
      label={labelOf(situation, noticeDeadline)}
    />
  );
}
