import { useContext } from "react";

import { Icon } from "@/shared/ui/icon";
import { NavigationLink } from "@/shared/ui/navigation-link";

import { menuForRole, navigationLabel } from "../navigation";
import type { PortalRole } from "../navigation";
import { PortalClientsContext } from "../session/portal-clients";
import { AccountControl } from "./account-control";
import type { AccountControlProps } from "./account-control";
import { MenuScenery } from "./menu-scenery";
import { navigationIcon } from "./navigation-icon";
import { ThemeControl } from "./theme-control";
import { useMenuCounts } from "./use-menu-counts";
import type { MenuCount } from "./use-menu-counts";

function MenuEntries({
  role,
  counts = {},
}: {
  role: PortalRole;
  counts?: Partial<Record<string, MenuCount>>;
}) {
  return (
    <ul className="portal-menu-list">
      {menuForRole(role).map((entry) => (
        <li key={entry.path}>
          <NavigationLink
            to={entry.path}
            icon={<Icon name={navigationIcon[entry.path]} size={18} />}
            count={counts[entry.path]}
          >
            {navigationLabel(entry, role)}
          </NavigationLink>
        </li>
      ))}
    </ul>
  );
}

function CountedMenuEntries({ role }: { role: PortalRole }) {
  return <MenuEntries role={role} counts={useMenuCounts(role)} />;
}

/** The destinations, theme and account, in the desktop menu and in the drawer. */
export function PortalMenu(account: AccountControlProps) {
  const { role } = account.user;
  const clients = useContext(PortalClientsContext);

  return (
    <>
      <MenuScenery />
      <nav aria-label="Menu principal" className="relative px-3 pb-6">
        {/* The layout takes its ERP client as a prop and can be mounted
            without the portal clients; then the menu counts nothing. */}
        {clients ? (
          <CountedMenuEntries role={role} />
        ) : (
          <MenuEntries role={role} />
        )}
      </nav>
      <div className="relative mt-auto px-3 pb-4">
        <div className="border-line space-y-3 border-t px-1 pt-4">
          <ThemeControl />
          <AccountControl {...account} />
        </div>
      </div>
    </>
  );
}
