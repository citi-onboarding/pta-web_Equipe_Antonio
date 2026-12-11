import { useState } from "react";

import { Button } from "@/shared/ui/button";
import { FilterField, filterControl } from "@/shared/ui/filter-panel";
import { Icon } from "@/shared/ui/icon";

import {
  FIRST_MONTH,
  MAX_MONTHS,
  addMonths,
  monthLabel,
  monthsBetween,
} from "../lib/month-range";
import {
  activePreset,
  periodPresets,
  presetPeriod,
} from "../lib/period-presets";
import type { MonitoringPeriod } from "../types/monitoring-metrics";

type PeriodFilterProps = {
  /** The period on screen. The page remounts the filter when it changes. */
  period: MonitoringPeriod;
  /** The current month in Recife, the last one that can be chosen. */
  currentMonth: string;
  onApply: (period: MonitoringPeriod) => void;
};

/**
 * One group of preset pills for the common periods. A custom period sits in a
 * closed `Personalizar` disclosure: two month selects and `Aplicar`, so a
 * period costs one request. An end before the start or a span over 12 months
 * cannot be chosen.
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
  const active = activePreset(period, currentMonth);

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
    <div className="mt-period">
      <div className="mt-presets" role="group" aria-label="Períodos rápidos">
        {periodPresets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="mt-pill"
            aria-pressed={active === preset}
            onClick={() => onApply(presetPeriod(preset, currentMonth))}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <details className="mt-custom-box">
        <summary className="mt-custom-toggle">
          Personalizar
          <span className="mt-chev" aria-hidden="true">
            <Icon name="chevron-down" size={16} />
          </span>
        </summary>
        <form
          aria-label="Período personalizado"
          className="mt-custom"
          onSubmit={(event) => {
            event.preventDefault();
            onApply({ from, to });
          }}
        >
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
        </form>
      </details>
    </div>
  );
}
