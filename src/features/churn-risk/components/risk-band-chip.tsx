import { Icon } from "@/shared/ui/icon";
import { StatusChip } from "@/shared/ui/status-chip";

export function RiskBandChip({ band }: { band: "high" | "medium" }) {
  if (band === "high") return <StatusChip tone="bad" label="Alto" />;
  return (
    <span className="risk-chip-medium font-display text-caption inline-flex items-center rounded-full py-1 leading-4.5 font-semibold">
      <Icon name="dot" size={14} />
      <span>Médio</span>
    </span>
  );
}
