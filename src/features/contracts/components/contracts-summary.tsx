import type { IconName } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";
import type { StatusTone } from "@/shared/ui/status-chip";

import type { ContractList, ContractSituation } from "../types/contracts";

type Card = {
  label: string;
  tone: StatusTone;
  icon: IconName;
  /** Whether the card stays with no contract in its situation. */
  alwaysShown: boolean;
};

// One card per situation, so a new situation does not compile without its
// card; a later situation can set `alwaysShown: false` to appear only when
// some contract is in it. Same order, icons and colors as the situations in
// the table. The period of "em breve" is set on the server, so the card does
// not name it.
const cards = {
  notice_overdue: {
    label: "Prazo de aviso vencido",
    tone: "bad",
    icon: "alert",
    alwaysShown: true,
  },
  notify_by: {
    label: "Avisar em breve",
    tone: "warn",
    icon: "clock",
    alwaysShown: true,
  },
  on_track: { label: "Em dia", tone: "ok", icon: "check", alwaysShown: true },
  expired: {
    label: "Vencido",
    tone: "neutral",
    icon: "cross",
    alwaysShown: true,
  },
  renewed_automatically: {
    label: "Renovado automaticamente",
    tone: "neutral",
    icon: "sync",
    alwaysShown: false,
  },
} as const satisfies Record<ContractSituation, Card>;

/** How many contracts are in each situation, as the server sent it. */
export function ContractsSummary({ list }: { list: ContractList }) {
  if (list.contracts.length === 0) return null;
  const counts = new Map<ContractSituation, number>();
  for (const { situation } of list.contracts)
    counts.set(situation, (counts.get(situation) ?? 0) + 1);
  const shown = (Object.keys(cards) as ContractSituation[]).flatMap(
    (situation) => {
      const count = counts.get(situation) ?? 0;
      const card: Card = cards[situation];
      return card.alwaysShown || count > 0 ? [{ situation, count, card }] : [];
    },
  );
  return (
    <div className="@container">
      <ul
        aria-label="Contratos por situação"
        className="grid grid-cols-1 gap-3 @xs:grid-cols-2 @3xl:grid-cols-4"
      >
        {shown.map(({ situation, count, card: { label, tone, icon } }) => (
          <li
            key={situation}
            className="border-line bg-surface-raised shadow-card flex flex-col items-start gap-2 rounded-lg border p-4"
          >
            <StatusChip tone={tone} icon={icon} label={label} />
            <span className="font-display text-ink text-record leading-tight font-extrabold tabular-nums">
              {count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
