import { Icon } from "@/shared/ui/icon";
import { NavigationLink } from "@/shared/ui/navigation-link";

import { menuForRole, navigationLabel } from "../navigation";
import { AccountControl } from "./account-control";
import type { AccountControlProps } from "./account-control";
import { MenuScenery } from "./menu-scenery";
import { navigationIcon } from "./navigation-icon";
import { ThemeControl } from "./theme-control";

/** The destinations, theme and account, in the desktop menu and in the drawer. */
export function PortalMenu(account: AccountControlProps) {
  const { role } = account.user;

  return (
    <>
      <MenuScenery />
      <nav aria-label="Menu principal" className="relative px-3 pb-6">
        <ul className="portal-menu-list">
          {menuForRole(role).map((entry) => (
            <li key={entry.path}>
              <NavigationLink
                to={entry.path}
                icon={<Icon name={navigationIcon[entry.path]} size={18} />}
              >
                {navigationLabel(entry, role)}
              </NavigationLink>
            </li>
          ))}
        </ul>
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
