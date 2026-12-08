import { useId } from "react";
import type { ReactNode, Ref } from "react";

/** A titled surface, exposed as a named region. */
export function Card({
  title,
  children,
  className = "",
  headingLevel = 2,
  quietTitle = false,
  action,
  ref,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  /** 3 for a card under a section heading. */
  headingLevel?: 2 | 3;
  /** A small muted title over a large figure, as in an indicator. */
  quietTitle?: boolean;
  /** A control at the end of the title line, such as `Ver tudo`. */
  action?: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  const titleId = useId();
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const heading = (
    <Heading
      id={titleId}
      className={
        quietTitle
          ? "text-ink-muted text-sm font-medium"
          : "font-display text-ink text-lg leading-7 font-bold"
      }
    >
      {title}
    </Heading>
  );
  return (
    <section
      ref={ref}
      aria-labelledby={titleId}
      className={`border-line bg-surface-raised shadow-card min-w-0 rounded-lg border p-4 sm:p-6 ${className}`}
    >
      {action ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {heading}
          {action}
        </div>
      ) : (
        heading
      )}
      <div className={quietTitle ? "mt-1" : "mt-3"}>{children}</div>
    </section>
  );
}
