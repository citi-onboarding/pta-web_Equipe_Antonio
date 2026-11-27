import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";

import { Drawer } from "@/shared/ui/drawer";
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

export function AppLayout({
  user,
  previewControl,
}: {
  user: PortalUser;
  previewControl?: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-zinc-200 px-4 sm:px-6 dark:border-zinc-800">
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
          <span className="font-semibold tracking-tight">DistriLux</span>
        </div>
        <div className="flex min-w-0 items-center gap-3 text-sm">
          <span className="truncate font-medium">{user.name}</span>
          <button
            type="button"
            disabled
            className="rounded-md border border-zinc-300 px-3 py-2 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          >
            Sair
          </button>
        </div>
      </header>
      {previewControl}
      <div className="md:grid md:min-h-[calc(100dvh-4rem)] md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-zinc-200 p-4 md:block dark:border-zinc-800">
          <PortalMenu role={user.role} />
        </aside>
        <main className="min-w-0 px-5 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
