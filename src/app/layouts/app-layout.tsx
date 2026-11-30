import { Outlet } from "react-router-dom";

import { ErpSyncStatusBadge } from "@/features/erp-sync-status/components/erp-sync-status-badge";
import type { ApiClient } from "@/shared/lib/api/create-client";
import { Drawer } from "@/shared/ui/drawer";
import { Logo } from "@/shared/ui/logo";
import { NavigationLink } from "@/shared/ui/navigation-link";

import { menuForRole, navigationLabel } from "../navigation";
import type { PortalUser } from "../navigation";

type PortalMenuProps = {
  role: PortalUser["role"];
};

function PortalMenu({ role }: PortalMenuProps) {
  return (
    <nav aria-label="Menu principal">
      <ul className="space-y-1">
        {menuForRole(role).map((entry) => (
          <li key={entry.path}>
            <NavigationLink to={entry.path}>
              {navigationLabel(entry, role)}
            </NavigationLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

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
  return (
    <div className="min-h-dvh">
      <header className="border-line flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="md:hidden">
            <Drawer
              title="Menu"
              openLabel="Abrir menu"
              closeLabel="Fechar menu"
              // Match the Tailwind md visibility rules for the mobile and desktop menus.
              closeWhenMatches="(min-width: 48rem)"
            >
              <PortalMenu role={user.role} />
            </Drawer>
          </div>
          <Logo variant="no-tagline" className="h-auto w-32" />
        </div>
        <div className="order-last w-full min-w-0 sm:order-none sm:w-auto">
          <ErpSyncStatusBadge client={erpSyncClient} />
        </div>
        {/* A zero basis keeps the e-mail and Sair beside the brand on phones; the e-mail truncates. */}
        <div className="flex min-w-0 flex-1 basis-0 items-center justify-end gap-3 text-sm sm:flex-none sm:basis-auto">
          <span className="truncate font-medium">{user.email}</span>
          <button
            type="button"
            aria-disabled={signingOut || undefined}
            onClick={signingOut ? undefined : onSignOut}
            className="border-line-forte font-display text-ink-muted rounded-md border px-3 py-2 font-semibold"
          >
            {signingOut ? "Saindo…" : "Sair"}
          </button>
        </div>
      </header>
      <div className="md:grid md:min-h-[calc(100dvh-4rem)] md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="border-line hidden border-r p-4 md:block">
          <PortalMenu role={user.role} />
        </aside>
        <main className="min-w-0 px-6 py-8 sm:px-8">
          <Outlet context={user} />
        </main>
      </div>
    </div>
  );
}
