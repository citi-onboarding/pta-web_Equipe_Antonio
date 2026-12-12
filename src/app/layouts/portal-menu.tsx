import { useContext } from "react";
import { useLocation } from "react-router-dom";

import { historyOrigin } from "@/features/customer-history/lib/history-actions";

import { Icon } from "@/shared/ui/icon";
import { NavigationLink } from "@/shared/ui/navigation-link";

import { menuForRole, navigation, navigationLabel } from "../navigation";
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
  const current = useOriginEntry();
  return (
    <ul className="portal-menu-list">
      {menuForRole(role).map((entry) => (
        <li key={entry.path}>
          <NavigationLink
            to={entry.path}
            icon={<Icon name={navigationIcon[entry.path]} size={18} />}
            count={counts[entry.path]}
            current={current === null ? undefined : current === entry.path}
          >
            {navigationLabel(entry, role)}
          </NavigationLink>
        </li>
      ))}
    </ul>
  );
}

/**
 * A customer opened from the risk or the overdue list keeps that list as the
 * current entry, so the menu does not jump to `Clientes`. Null: by address.
 */
function useOriginEntry(): string | null {
  const { pathname, state } = useLocation();
  if (!pathname.startsWith(`${navigation.customers.path}/`)) return null;
  const origin = historyOrigin(state);
  if (origin === "risk") return navigation.atRiskCustomers.path;
  if (origin === "overdue") return navigation.overdueCustomers.path;
  return null;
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
