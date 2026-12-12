import type { ComponentProps, ReactNode } from "react";
import { Link } from "react-router-dom";

type BackLinkProps = Pick<ComponentProps<typeof Link>, "to" | "state"> & {
  /** The page it goes back to, as in `Clientes`. */
  children: string;
};

/**
 * A rounded pill with the name of the page it goes back to: faded until the
 * pointer is over it or it is pressed, then blue. The hidden words keep the
 * name `Voltar para …` for screen readers.
 */
export function BackLink({ to, state, children }: BackLinkProps) {
  return (
    <Link
      to={to}
      state={state}
      className="ui-interactive font-display border-line-forte text-ink-muted text-menu hover:border-azul hover:bg-azul-bg hover:text-azul active:border-azul active:bg-azul active:text-on-azul inline-flex min-h-11 w-fit max-w-full min-w-0 items-center rounded-full border px-6 py-2 font-bold break-words"
    >
      <span className="sr-only">Voltar para</span> {children}
    </Link>
  );
}

/** Back links side by side, wrapping on narrow screens. */
export function BackLinks({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">{children}</div>
  );
}
