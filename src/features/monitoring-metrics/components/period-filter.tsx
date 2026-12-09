import { useState } from "react";

import { Button } from "@/shared/ui/button";
import {
  FilterField,
  filterControl,
  FilterPanel,
} from "@/shared/ui/filter-panel";

import {
  FIRST_MONTH,
  MAX_MONTHS,
  addMonths,
  monthLabel,
  monthsBetween,
} from "../lib/month-range";
import type { MonitoringPeriod } from "../types/monitoring-metrics";

type PeriodFilterProps = {
  /** The period on screen. The page remounts the filter when it changes. */
  period: MonitoringPeriod;
  /** The current month in Recife, the last one that can be chosen. */
  currentMonth: string;
  onApply: (period: MonitoringPeriod) => void;
};

/**
 * Two month selects and an `Aplicar` button, so a period costs one request.
 * An end before the start or a span over 12 months cannot be chosen.
 */
export function PeriodFilter({
  period,
  currentMonth,
  onApply,
}: PeriodFilterProps) {
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const months = monthsBetween(FIRST_MONTH, currentMonth);
  const lastEnd = addMonths(from, MAX_MONTHS - 1);

  function chooseFrom(next: string) {
    setFrom(next);
    const furthest = addMonths(next, MAX_MONTHS - 1);
    if (to < next) {
      setTo(next);
    } else if (to > furthest) {
      setTo(furthest);
    }
  }

  return (
    <FilterPanel label="Período" onSubmit={() => onApply({ from, to })}>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <FilterField label="De">
          <select
            className={filterControl}
            value={from}
            onChange={(event) => chooseFrom(event.target.value)}
          >
            {months.map((month) => (
              <option key={month} value={month}>
                {monthLabel(month)}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Até">
          <select
            className={filterControl}
            value={to}
            onChange={(event) => setTo(event.target.value)}
          >
            {months.map((month) => (
              <option
                key={month}
                value={month}
                disabled={month < from || month > lastEnd}
              >
                {monthLabel(month)}
              </option>
            ))}
          </select>
        </FilterField>
        <Button type="submit" variant="secondary">
          Aplicar
        </Button>
      </div>
    </FilterPanel>
  );
}
