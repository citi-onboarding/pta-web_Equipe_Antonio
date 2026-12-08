import { Icon } from "./icon";
import type { IconName } from "./icon";

export type StatusTone = "ok" | "warn" | "bad" | "neutral";

type StatusChipProps = {
  tone: StatusTone;
  label: string;
  /** Defaults to the icon of the tone. */
  icon?: IconName;
};

// `neutral` marks a state without a color alert, such as a draft or an
// expired contract. Every tone has its own icon, so that none depends on color.
const tones = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
  neutral: "bg-azul-bg text-ink ring-1 ring-inset ring-azul/60",
} as const;

const icons = {
  ok: "check",
  warn: "warning",
  bad: "alert",
  neutral: "dot",
} as const satisfies Record<StatusTone, IconName>;

export function StatusChip({
  tone,
  label,
  icon = icons[tone],
}: StatusChipProps) {
  return (
    <span
      className={`font-display text-caption inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 leading-4.5 font-semibold ${tones[tone]}`}
    >
      <Icon name={icon} size={14} />
      <span>{label}</span>
    </span>
  );
}
