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
      className="font-display text-ink-muted hover:bg-surface-alt aria-[current=page]:bg-surface-alt aria-[current=page]:text-azul focus-visible:outline-azul block rounded-md px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </NavLink>
  );
}
