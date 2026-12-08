import { useLayoutEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { ErpSyncStatusBadge } from "@/features/erp-sync-status/components/erp-sync-status-badge";
import type { ApiClient } from "@/shared/lib/api/create-client";
import { Drawer } from "@/shared/ui/drawer";
import { Logo } from "@/shared/ui/logo";

import type { PortalUser } from "../navigation";
import { PortalMenu } from "./portal-menu";
import { PortalSidebar } from "./portal-sidebar";

type AppLayoutProps = {
  user: PortalUser;
  onSignOut: () => void;
  signingOut: boolean;
  erpSyncClient: ApiClient;
};

export function AppLayout({
  user,
  onSignOut,
  signingOut,
  erpSyncClient,
}: AppLayoutProps) {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const main = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;

    // Replay the visual entry without remounting the route or moving focus.
    // The finished fade keeps no fill, so it is started again: taking its
    // name away for one style read ends it, and giving it back starts it.
    const element = main.current;
    if (!element) return;
    element.style.animationName = "none";
    element.getBoundingClientRect();
    element.style.animationName = "";
  }, [pathname]);

  const account = { user, onSignOut, signingOut };

  return (
    <div className="portal-backdrop flex min-h-dvh flex-col">
      <header className="portal-header bg-surface flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 md:py-2">
        <div className="flex min-w-0 items-center gap-3">
          <div className="md:hidden">
            <Drawer
              title="Menu"
              openLabel="Abrir menu"
              closeLabel="Fechar menu"
              // Match the Tailwind md visibility rules for the mobile and desktop menus.
              closeWhenMatches="(min-width: 48rem)"
            >
              <PortalMenu {...account} />
            </Drawer>
          </div>
          <Logo variant="no-tagline" className="h-auto w-32.5" />
        </div>
        <div className="w-full min-w-0 sm:w-auto">
          <ErpSyncStatusBadge client={erpSyncClient} />
        </div>
      </header>
      <div className="flex flex-1">
        <PortalSidebar {...account} />
        <main
          ref={main}
          className="portal-enter mx-auto w-full max-w-326 min-w-0 flex-1 px-4 pt-6 pb-12 sm:px-6 md:px-8 md:pt-8"
        >
          <Outlet context={user} />
        </main>
      </div>
    </div>
  );
}
