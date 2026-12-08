import { useId } from "react";
import type { ReactNode } from "react";

/** A titled surface, exposed as a named region. */
export function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`border-line bg-surface-raised shadow-card min-w-0 rounded-lg border p-4 sm:p-6 ${className}`}
    >
      <h2
        id={titleId}
        className="font-display text-ink text-lg leading-7 font-bold"
      >
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
