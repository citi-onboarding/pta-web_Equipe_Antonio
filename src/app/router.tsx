import type { ReactElement } from "react";
import { createBrowserRouter } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

import { AppLayout } from "./layouts/app-layout";
import { navigation } from "./navigation";
import type { PortalUser } from "./navigation";
import { AtRiskCustomersPage } from "./routes/at-risk-customers-page";
import { ContractsPage } from "./routes/contracts-page";
import { CustomersPage } from "./routes/customers-page";
import { DashboardPage } from "./routes/dashboard-page";
import { DocumentTriagePage } from "./routes/document-triage-page";
import { FinanceQueuePage } from "./routes/finance-queue-page";
import { HistoryImportPage } from "./routes/history-import-page";
import { LoginPage } from "./routes/login-page";
import { NotFoundPage } from "./routes/not-found-page";
import { OrdersPage } from "./routes/orders-page";
import { OverdueCustomersPage } from "./routes/overdue-customers-page";
import { RouteErrorPage } from "./routes/route-error-page";
import { SynchronizationPage } from "./routes/synchronization-page";
import { UsersPage } from "./routes/users-page";
import { SessionBoundary } from "./session/session-boundary";
import { SessionIndex, SessionPage } from "./session/session-route-pages";

const pages = {
  [navigation.customers.path]: () => <CustomersPage />,
  [navigation.orders.path]: (user: PortalUser) => (
    <OrdersPage role={user.role} />
  ),
  [navigation.triage.path]: () => <DocumentTriagePage />,
  [navigation.dashboard.path]: () => <DashboardPage />,
  [navigation.atRiskCustomers.path]: () => <AtRiskCustomersPage />,
  [navigation.overdueCustomers.path]: () => <OverdueCustomersPage />,
  [navigation.contracts.path]: () => <ContractsPage />,
  [navigation.financeQueue.path]: () => <FinanceQueuePage />,
  [navigation.users.path]: () => <UsersPage />,
  [navigation.historyImport.path]: () => <HistoryImportPage />,
  [navigation.synchronization.path]: () => <SynchronizationPage />,
} satisfies Record<
  (typeof navigation)[keyof typeof navigation]["path"],
  (user: PortalUser) => ReactElement
>;

function createProtectedChildren(): RouteObject[] {
  return [
    { index: true, element: <SessionIndex /> },
    ...Object.entries(pages).map(([path, createPage]) => ({
      path,
      element: <SessionPage path={path} createPage={createPage} />,
    })),
  ];
}

export function createPortalRoutes(
  user: PortalUser,
  onSignOut: () => void,
): RouteObject[] {
  return [
    {
      path: "/",
      element: (
        <AppLayout user={user} onSignOut={onSignOut} signingOut={false} />
      ),
      errorElement: <RouteErrorPage />,
      children: createProtectedChildren(),
    },
    {
      path: "*",
      element: <NotFoundPage />,
    },
  ];
}

export const router = createBrowserRouter([
  {
    path: "/entrar",
    element: <LoginPage />,
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/",
    element: <SessionBoundary />,
    errorElement: <RouteErrorPage />,
    children: createProtectedChildren(),
  },
  { path: "*", element: <NotFoundPage /> },
]);
