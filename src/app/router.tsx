import type { ReactElement } from "react";
import { createBrowserRouter } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

import { navigation } from "./navigation";
import type { PortalUser } from "./navigation";
import { AtRiskCustomersPage } from "./routes/at-risk-customers-page";
import { ContractsPage } from "./routes/contracts-page";
import { ContractProposalPage } from "./routes/contract-proposal-page";
import { CustomersPage } from "./routes/customers-page";
import { CustomerDetailPage } from "./routes/customer-detail-page";
import { CustomerHistoryPage } from "./routes/customer-history-page";
import { DashboardPage } from "./routes/dashboard-page";
import { DocumentTriageDetailPage } from "./routes/document-triage-detail-page";
import { DocumentTriagePage } from "./routes/document-triage-page";
import { FinanceQueuePage } from "./routes/finance-queue-page";
import { ForwardedDocumentsPage } from "./routes/forwarded-documents-page";
import { HistoryImportPage } from "./routes/history-import-page";
import { LoginPage } from "./routes/login-page";
import { MonitoringMetricsPage } from "./routes/monitoring-metrics-page";
import { NotFoundPage } from "./routes/not-found-page";
import { OrdersPage } from "./routes/orders-page";
import { OrderDetailPage } from "./routes/order-detail-page";
import { OverdueCustomersPage } from "./routes/overdue-customers-page";
import { RouteErrorPage } from "./routes/route-error-page";
import { SynchronizationPage } from "./routes/synchronization-page";
import { UsersPage } from "./routes/users-page";
import { SessionBoundary } from "./session/session-boundary";
import { SessionIndex, SessionPage } from "./session/session-route-pages";

const pages = {
  [navigation.customers.path]: (user: PortalUser) => (
    <CustomersPage role={user.role} userId={user.id} />
  ),
  [navigation.orders.path]: (user: PortalUser) => (
    <OrdersPage role={user.role} />
  ),
  [navigation.triage.path]: () => <DocumentTriagePage />,
  [navigation.forwardedDocuments.path]: (user: PortalUser) => {
    if (user.role === "ADMIN") {
      throw new Error(`Unexpected role for forwarded documents: ${user.role}`);
    }
    return <ForwardedDocumentsPage role={user.role} />;
  },
  [navigation.dashboard.path]: (user: PortalUser) => (
    <DashboardPage role={user.role} />
  ),
  [navigation.metrics.path]: (user: PortalUser) => (
    <MonitoringMetricsPage role={user.role} />
  ),
  [navigation.atRiskCustomers.path]: (user: PortalUser) => {
    if (user.role !== "MANAGER" && user.role !== "SELLER") {
      throw new Error(`Unexpected role for at-risk customers: ${user.role}`);
    }
    return <AtRiskCustomersPage role={user.role} userId={user.id} />;
  },
  [navigation.overdueCustomers.path]: () => <OverdueCustomersPage />,
  [navigation.contracts.path]: () => <ContractsPage />,
  [navigation.financeQueue.path]: (user: PortalUser) => (
    <FinanceQueuePage role={user.role} />
  ),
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
    {
      path: "triagem/:id",
      element: (
        <SessionPage
          path={navigation.triage.path}
          createPage={(user) => <DocumentTriageDetailPage role={user.role} />}
        />
      ),
    },
    {
      path: "triagem/:id/contrato",
      element: (
        <SessionPage
          path={navigation.contracts.path}
          createPage={() => <ContractProposalPage />}
        />
      ),
    },
    {
      path: "clientes/:code",
      element: (
        <SessionPage
          path={navigation.customers.path}
          createPage={(user) => (
            <CustomerDetailPage role={user.role} userId={user.id} />
          )}
        />
      ),
    },
    {
      path: "clientes/:code/historico",
      element: (
        <SessionPage
          path={navigation.customers.path}
          createPage={(user) => (
            <CustomerHistoryPage role={user.role} userId={user.id} />
          )}
        />
      ),
    },
    {
      path: "pedidos/:id",
      element: (
        <SessionPage
          path={navigation.orders.path}
          createPage={(user) => (
            <OrderDetailPage role={user.role} userId={user.id} />
          )}
        />
      ),
    },
  ];
}

// The production route tree. Tests mount it in a memory router, so they cover
// the same guard, layout and pages the browser router uses.
export const portalRoutes: RouteObject[] = [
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
];

export const router = createBrowserRouter(portalRoutes);
