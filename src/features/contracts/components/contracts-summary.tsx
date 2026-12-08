import type { IconName } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";
import type { StatusTone } from "@/shared/ui/status-chip";

import type { ContractList, ContractSituation } from "../types/contracts";

// Same order, icons and colors as the situations in the table. The period of
// "em breve" is set on the server, so the card does not name it.
const cards = [
  {
    situation: "notice_overdue",
    label: "Prazo de aviso vencido",
    tone: "bad",
    icon: "alert",
  },
  {
    situation: "notify_by",
    label: "Avisar em breve",
    tone: "warn",
    icon: "clock",
  },
  { situation: "on_track", label: "Em dia", tone: "ok", icon: "check" },
  { situation: "expired", label: "Vencido", tone: "neutral", icon: "cross" },
] as const satisfies readonly {
  situation: ContractSituation;
  label: string;
  tone: StatusTone;
  icon: IconName;
}[];

/** How many contracts are in each situation, as the server sent it. */
export function ContractsSummary({ list }: { list: ContractList }) {
  if (list.contracts.length === 0) return null;
  return (
    <div className="@container">
      <ul
        aria-label="Contratos por situação"
        className="grid grid-cols-1 gap-3 @xs:grid-cols-2 @3xl:grid-cols-4"
      >
        {cards.map(({ situation, label, tone, icon }) => (
          <li
            key={situation}
            className="border-line bg-surface-raised shadow-card flex flex-col items-start gap-2 rounded-lg border p-4"
          >
            <StatusChip tone={tone} icon={icon} label={label} />
            <span className="font-display text-ink text-record leading-tight font-extrabold tabular-nums">
              {
                list.contracts.filter(
                  (contract) => contract.situation === situation,
                ).length
              }
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
