import type { ComponentProps } from "react";
import { NavLink } from "react-router-dom";

type NavigationLinkProps = Pick<
  ComponentProps<typeof NavLink>,
  "children" | "to"
>;

export function NavigationLink({ children, to }: NavigationLinkProps) {
  return (
    <NavLink
      to={to}
      className="ui-interactive font-display text-ink-muted hover:bg-surface-alt aria-[current=page]:bg-surface-alt aria-[current=page]:text-azul aria-[current=page]:border-l-azul block min-h-11 content-center rounded-md border-l-2 border-transparent px-3 py-2 text-sm font-semibold"
    >
      {children}
    </NavLink>
  );
}
