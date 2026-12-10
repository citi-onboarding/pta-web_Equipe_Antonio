import { useId } from "react";
import type { ReactNode } from "react";

/** A titled part of a result, exposed as a named region. */
export function ResultSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="border-line bg-surface-raised shadow-card min-w-0 rounded-lg border p-4 break-words sm:p-6"
    >
      <h3 id={titleId} className="font-display text-ink text-lg font-bold">
        {title}
      </h3>
      <div className="mt-3 leading-tight">{children}</div>
    </section>
  );
}
