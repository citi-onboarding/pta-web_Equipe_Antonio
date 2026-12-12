import { useId, useRef, useState } from "react";

import { readPreference, writePreference } from "@/shared/lib/preference";
import { Icon } from "@/shared/ui/icon";

import type { AccountControlProps } from "./account-control";
import { PortalMenu } from "./portal-menu";
import { useSidebarPeek } from "./use-sidebar-peek";

/**
 * The desktop menu. Pinned, it stays open beside the content. Unpinned, it
 * waits as its control and slides over the content when the pointer comes
 * near or the keyboard reaches it.
 */
export function PortalSidebar(account: AccountControlProps) {
  const [pinned, setPinned] = useState(
    () => readPreference("distrilux.menu", ["open", "closed"]) === "open",
  );
  const aside = useRef<HTMLElement>(null);
  const { peeking, putAway, handlers } = useSidebarPeek(aside, pinned);
  const open = pinned || peeking;
  const contentId = useId();

  function togglePin() {
    if (pinned) putAway();
    setPinned(!pinned);
    writePreference("distrilux.menu", pinned ? "closed" : "open");
  }

  return (
    <aside
      ref={aside}
      className="portal-sidebar"
      data-open={open}
      data-pinned={pinned}
      {...handlers}
    >
      <button
        type="button"
        aria-label={pinned ? "Soltar menu lateral" : "Fixar menu lateral"}
        aria-expanded={open}
        aria-controls={contentId}
        onClick={togglePin}
        className="portal-sidebar-toggle ring-surface bg-azul text-on-azul hover:bg-azul-hover grid size-8 place-items-center rounded-full ring-2"
      >
        <Icon name={pinned ? "chevron-left" : "chevron-right"} />
      </button>
      <div
        id={contentId}
        hidden={!open}
        className="portal-sidebar-panel border-line bg-surface h-full border-r"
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
