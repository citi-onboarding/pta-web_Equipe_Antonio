import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

type NavigationLinkProps = {
  to: string;
  /** Decorative icon before the label. */
  icon?: ReactNode;
  children: ReactNode;
};

export function NavigationLink({ to, icon, children }: NavigationLinkProps) {
  return (
    <NavLink
      to={to}
      className="ui-interactive font-display text-ink-muted text-menu hover:text-ink hover:bg-item-atual aria-[current=page]:bg-item-atual aria-[current=page]:text-ink aria-[current=page]:border-l-azul flex min-h-11 items-center gap-3 rounded-md border-l-3 border-transparent px-2 py-2 font-semibold aria-[current=page]:font-bold"
    >
      {icon}
      {children}
    </NavLink>
  );
}
