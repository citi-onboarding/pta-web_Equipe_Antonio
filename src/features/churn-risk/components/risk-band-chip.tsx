import { StatusChip } from "@/shared/ui/status-chip";

export function RiskBandChip({ band }: { band: "high" | "medium" }) {
  return (
    <StatusChip
      tone={band === "high" ? "bad" : "warn"}
      label={band === "high" ? "Alto" : "Médio"}
    />
  );
}
