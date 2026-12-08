import { useId, useState } from "react";

import { Icon } from "@/shared/ui/icon";

import type { PortalRole, PortalUser } from "../navigation";

const roleName = {
  SELLER: "Vendas",
  MANAGER: "Gerência",
  FINANCE: "Financeiro",
  ADMIN: "Administração",
} satisfies Record<PortalRole, string>;

export type AccountControlProps = {
  user: PortalUser;
  onSignOut: () => void;
  signingOut: boolean;
};

export function AccountControl({
  user,
  onSignOut,
  signingOut,
}: AccountControlProps) {
  const [open, setOpen] = useState(false);
  const actionsId = useId();

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={actionsId}
        onClick={() => setOpen(!open)}
        className="hover:bg-surface-alt flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left"
      >
        <span
          aria-hidden="true"
          className="border-line bg-surface-alt font-display text-azul grid size-10 shrink-0 place-items-center rounded-full border font-bold"
        >
          {user.email.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span
            title={user.email}
            className="font-display text-ink block truncate text-sm font-bold"
          >
            {user.email}
          </span>{" "}
          <span className="text-ink-muted text-caption block leading-4">
            {roleName[user.role]}
          </span>
        </span>
        {!open && (
          <span className="text-ink-muted">
            <Icon name="chevron-right" />
          </span>
        )}
      </button>
      <div id={actionsId} className="shrink-0 empty:hidden">
        {open && (
          <button
            type="button"
            aria-disabled={signingOut || undefined}
            onClick={signingOut ? undefined : onSignOut}
            className="ui-interactive border-line-forte font-display text-ink hover:bg-surface-alt text-caption inline-flex min-h-11 items-center gap-1 rounded-md border px-2 font-semibold md:min-h-8"
          >
            <Icon name="sign-out" size={14} />
            {signingOut ? "Saindo…" : "Sair"}
          </button>
        )}
      </div>
    </div>
  );
}
