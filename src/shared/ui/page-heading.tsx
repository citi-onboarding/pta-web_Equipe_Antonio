import type { ReactNode } from "react";

type PageHeadingProps = {
  title: string;
  /** Short line above the title. CSS shows it in capitals. */
  eyebrow?: string;
  subtitle?: string;
  /** The page's main control, at the end of the heading. */
  action?: ReactNode;
};

/** The line above a title. CSS shows it in capitals. */
export function Eyebrow({ children }: { children: string }) {
  return (
    <p className="font-display text-azul text-caption tracking-eyebrow font-semibold uppercase">
      {children}
    </p>
  );
}

export function PageHeading({
  title,
  eyebrow,
  subtitle,
  action,
}: PageHeadingProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 className="font-display text-ink text-3xl leading-tight font-extrabold break-words sm:text-4xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-ink-muted text-subtitle">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
