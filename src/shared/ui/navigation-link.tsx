import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type NavigationLinkProps = {
  to: string;
  /** Decorative icon before the label. */
  icon?: ReactNode;
  /**
   * Work waiting behind the entry: the number is shown, and its words, such
   * as `2 clientes`, join the link's name in parentheses, so it is read
   * once. Parentheses, not a comma: a browser may put a space before the
   * hidden words.
   */
  count?: { value: number; words: string };
  children: ReactNode;
};

export function NavigationLink({
  to,
  icon,
  count,
  children,
}: NavigationLinkProps) {
  return (
    <NavLink
      to={to}
      className="ui-interactive nav-rise font-display text-ink-muted text-menu hover:text-ink hover:bg-item-atual aria-current-page:bg-item-atual aria-current-page:text-ink aria-current-page:border-l-azul flex min-h-11 items-center gap-3 rounded-md border-l-3 border-transparent px-2 py-2 font-semibold aria-current-page:font-bold"
    >
      {icon}
      {children}
      {count ? (
        <>
          {" "}
          <span className="sr-only">{`(${count.words})`}</span>
          <span
            aria-hidden="true"
            className="border-line-forte text-ink text-caption ms-auto grid h-6 min-w-6 shrink-0 place-items-center rounded-full border px-1 font-bold tabular-nums"
          >
            {count.value}
          </span>
        </>
      ) : null}
    </NavLink>
  );
}
