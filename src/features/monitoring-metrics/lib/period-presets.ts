import type { MonitoringPeriod } from "../types/monitoring-metrics";
import { FIRST_MONTH, addMonths } from "./month-range";

export type PeriodPreset = { label: string; months: number };

export const periodPresets: readonly PeriodPreset[] = [
  { label: "Mês atual", months: 1 },
  { label: "3 meses", months: 3 },
  { label: "6 meses", months: 6 },
  { label: "12 meses", months: 12 },
];

/** The period of a preset: its last `months` months ending at `currentMonth`. */
export function presetPeriod(
  preset: PeriodPreset,
  currentMonth: string,
): MonitoringPeriod {
  const from = addMonths(currentMonth, 1 - preset.months);
  return { from: from < FIRST_MONTH ? FIRST_MONTH : from, to: currentMonth };
}

/** The preset the period equals, if any. */
export function activePreset(
  period: MonitoringPeriod,
  currentMonth: string,
): PeriodPreset | undefined {
  return periodPresets.find((preset) => {
    const candidate = presetPeriod(preset, currentMonth);
    return candidate.from === period.from && candidate.to === period.to;
  });
}
