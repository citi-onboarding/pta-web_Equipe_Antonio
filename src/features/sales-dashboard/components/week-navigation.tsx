import { addDays, formatCivilDate } from "@/shared/lib/civil-date";
import type { CivilDate } from "@/shared/lib/civil-date";

const arrowButtonClass =
  "rounded-md border border-line-forte px-3 py-2 font-display font-semibold text-ink hover:bg-surface-alt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul disabled:opacity-50";

/** The selected week's dates between the previous and next week buttons. */
export function WeekNavigation({
  weekStart,
  previousDisabled,
  nextDisabled,
  onPrevious,
  onNext,
}: {
  weekStart?: CivilDate;
  previousDisabled: boolean;
  nextDisabled: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={arrowButtonClass}
        disabled={previousDisabled}
        onClick={onPrevious}
      >
        <span aria-hidden="true">← </span>Semana anterior
      </button>
      <p
        aria-live="polite"
        className="min-w-48 text-center font-semibold tabular-nums"
      >
        {weekStart
          ? `${formatCivilDate(weekStart)} a ${formatCivilDate(addDays(weekStart, 6))}`
          : null}
      </p>
      <button
        type="button"
        className={arrowButtonClass}
        disabled={nextDisabled}
        onClick={onNext}
      >
        Próxima semana<span aria-hidden="true"> →</span>
      </button>
    </div>
  );
}
