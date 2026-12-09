import type { ReactNode } from "react";

/** The look of every input and select inside a `FilterField`. */
export const filterControl =
  "ui-field border-line-forte bg-surface text-ink placeholder:text-ink-muted min-h-12 w-full min-w-0 rounded-md border px-4 py-2";

type FilterFieldProps = {
  label: string;
  /** One control, with the `filterControl` class. */
  children: ReactNode;
};

export function FilterField({ label, children }: FilterFieldProps) {
  return (
    <label className="grid min-w-0 content-start gap-2">
      <span className="font-display text-ink-muted text-caption font-semibold">
        {label}
      </span>
      {children}
    </label>
  );
}

type FilterPanelProps = {
  /** Accessible name of the form. */
  label: string;
  onSubmit?: () => void;
  children: ReactNode;
};

/** A card of filters. Submitting it never reloads the page. */
export function FilterPanel({ label, onSubmit, children }: FilterPanelProps) {
  return (
    <form
      aria-label={label}
      className="border-line bg-surface-raised shadow-card grid min-w-0 gap-4 rounded-lg border p-4 sm:p-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      {children}
    </form>
  );
}
