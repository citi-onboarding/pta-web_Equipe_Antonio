import type { ReactElement } from "react";
import { Navigate, useOutletContext } from "react-router-dom";

import { landingByRole, menuForRole } from "../navigation";
import type { PortalUser } from "../navigation";
import { AccessDeniedPage } from "../routes/access-denied-page";

export function SessionIndex() {
  const user = useOutletContext<PortalUser>();
  return <Navigate to={landingByRole[user.role]} replace />;
}

export function SessionPage({
  path,
  createPage,
}: {
  path: string;
  createPage: (user: PortalUser) => ReactElement;
}) {
  const user = useOutletContext<PortalUser>();
  return menuForRole(user.role).some((entry) => entry.path === path) ? (
    createPage(user)
  ) : (
    <AccessDeniedPage homePath={landingByRole[user.role]} />
  );
}
