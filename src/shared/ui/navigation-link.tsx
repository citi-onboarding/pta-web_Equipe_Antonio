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
      className="block rounded-md px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200"
    >
      {children}
    </NavLink>
  );
}
