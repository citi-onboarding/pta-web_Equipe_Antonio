import { useId, useState } from "react";

import { readPreference, writePreference } from "@/shared/lib/preference";
import { Icon } from "@/shared/ui/icon";

import type { AccountControlProps } from "./account-control";
import { PortalMenu } from "./portal-menu";

/** The desktop menu, collapsed to its control until the person opens it. */
export function PortalSidebar(account: AccountControlProps) {
  const [open, setOpen] = useState(
    () => readPreference("distrilux.menu", ["open", "closed"]) === "open",
  );
  const contentId = useId();

  function toggle() {
    setOpen(!open);
    writePreference("distrilux.menu", open ? "closed" : "open");
  }

  return (
    <aside className="portal-sidebar" data-open={open}>
      <button
        type="button"
        aria-label="Menu lateral"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={toggle}
        className="portal-sidebar-toggle ring-surface bg-azul text-on-azul hover:bg-azul-hover grid size-8 place-items-center rounded-full ring-2"
      >
        <Icon name={open ? "chevron-left" : "chevron-right"} />
      </button>
      <div
        id={contentId}
        hidden={!open}
        className="portal-sidebar-panel border-line bg-surface relative h-full border-r"
      >
        <div className="flex h-full flex-col overflow-x-hidden overflow-y-auto">
          <p className="portal-menu-title font-display text-ink-muted text-caption relative px-6 pt-6 pb-2 font-semibold uppercase">
            Menu
          </p>
          <PortalMenu {...account} />
        </div>
      </div>
    </aside>
  );
}
