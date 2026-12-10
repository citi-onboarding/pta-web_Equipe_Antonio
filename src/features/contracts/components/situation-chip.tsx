import { formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";
import type { IconName } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";
import type { StatusTone } from "@/shared/ui/status-chip";

import type { ContractSituation } from "../types/contracts";

const looks = {
  on_track: { tone: "ok", icon: "check" },
  notify_by: { tone: "warn", icon: "clock" },
  notice_overdue: { tone: "bad", icon: "alert" },
  expired: { tone: "neutral", icon: "cross" },
  renewed_automatically: { tone: "neutral", icon: "sync" },
} as const satisfies Record<
  ContractSituation,
  { tone: StatusTone; icon: IconName }
>;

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
      {...looks[situation]}
      label={labelOf(situation, noticeDeadline)}
    />
  );
}
