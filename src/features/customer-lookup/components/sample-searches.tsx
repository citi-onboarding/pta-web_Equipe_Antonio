import { useId } from "react";

import { EXAMPLE_SEARCHES } from "../api/example-customers";

/** Only for sample customers: with real ones it would suggest their names. */
export function SampleSearches({
  onChoose,
}: {
  onChoose: (term: string) => void;
}) {
  const labelId = useId();
  return (
    <div
      role="group"
      aria-labelledby={labelId}
      className="flex min-w-0 flex-wrap items-center gap-2"
    >
      <span id={labelId} className="text-ink-muted text-sm">
        Experimente:
      </span>
      {EXAMPLE_SEARCHES.map((term) => (
        <button
          key={term}
          type="button"
          className="ui-interactive border-line-forte font-display text-ink text-caption hover:border-azul min-h-8 rounded-full border px-4 font-bold"
          onClick={() => onChoose(term)}
        >
          {term}
        </button>
      ))}
    </div>
  );
}
