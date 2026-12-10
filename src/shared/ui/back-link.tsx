import type { ComponentProps } from "react";
import { Link } from "react-router-dom";

import { Icon } from "./icon";

type BackLinkProps = Pick<ComponentProps<typeof Link>, "to" | "state"> & {
  /** The page it goes back to, as in `Clientes`. */
  children: string;
};

export function BackLink({ to, state, children }: BackLinkProps) {
  return (
    <Link
      to={to}
      state={state}
      className="group flex w-fit min-w-0 items-center gap-3 rounded-md"
    >
      <span className="border-azul text-azul group-hover:bg-azul-bg grid size-11 shrink-0 place-items-center rounded-full border">
        <Icon name="arrow-left" size={18} />
      </span>
      <span className="min-w-0">
        <span className="text-ink-muted text-caption block leading-4 font-medium">
          Voltar para
        </span>{" "}
        <span className="font-display text-ink text-menu block font-bold break-words">
          {children}
        </span>
      </span>
    </Link>
  );
}
