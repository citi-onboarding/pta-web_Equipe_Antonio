import type { ReactElement } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

import { AppLayout } from "./layouts/app-layout";
import { landingByRole, navigation } from "./navigation";
import type { PortalRole, PortalUser } from "./navigation";
import { getPreviewUser, previewRoleKey } from "./preview-profile";
import { PreviewProfileSelect } from "./preview-profile-select";
import { AtRiskCustomersPage } from "./routes/at-risk-customers-page";
import { ContractsPage } from "./routes/contracts-page";
import { CustomersPage } from "./routes/customers-page";
import { DashboardPage } from "./routes/dashboard-page";
import { DocumentTriagePage } from "./routes/document-triage-page";
import { FinanceQueuePage } from "./routes/finance-queue-page";
import { HistoryImportPage } from "./routes/history-import-page";
import { NotFoundPage } from "./routes/not-found-page";
import { OrdersPage } from "./routes/orders-page";
import { RouteErrorPage } from "./routes/route-error-page";
import { SynchronizationPage } from "./routes/synchronization-page";
import { UsersPage } from "./routes/users-page";

export function createPortalRoutes(
  user: PortalUser,
  previewControl?: ReactElement,
): RouteObject[] {
  const pages = {
    [navigation.customers.path]: <CustomersPage />,
    [navigation.orders.path]: <OrdersPage role={user.role} />,
    [navigation.triage.path]: <DocumentTriagePage />,
    [navigation.dashboard.path]: <DashboardPage />,
    [navigation.atRiskCustomers.path]: <AtRiskCustomersPage />,
    [navigation.contracts.path]: <ContractsPage />,
    [navigation.financeQueue.path]: <FinanceQueuePage />,
    [navigation.users.path]: <UsersPage />,
    [navigation.historyImport.path]: <HistoryImportPage />,
    [navigation.synchronization.path]: <SynchronizationPage />,
  } satisfies Record<
    (typeof navigation)[keyof typeof navigation]["path"],
    ReactElement
  >;

  return [
    {
      path: "/",
      element: <AppLayout user={user} previewControl={previewControl} />,
      errorElement: <RouteErrorPage />,
      children: [
        {
          index: true,
          element: <Navigate to={landingByRole[user.role]} replace />,
        },
        ...Object.entries(pages).map(([path, element]) => ({
          path,
          element,
        })),
      ],
    },
    {
      path: "*",
      element: <NotFoundPage />,
    },
  ];
}

const previewUser = getPreviewUser(
  import.meta.env.DEV ? sessionStorage.getItem(previewRoleKey) : null,
);

function selectPreviewRole(role: PortalRole) {
  sessionStorage.setItem(previewRoleKey, role);
  window.location.assign("/");
}

export const router = createBrowserRouter(
  createPortalRoutes(
    previewUser,
    import.meta.env.DEV ? (
      <PreviewProfileSelect
        role={previewUser.role}
        onSelect={selectPreviewRole}
      />
    ) : undefined,
  ),
);
