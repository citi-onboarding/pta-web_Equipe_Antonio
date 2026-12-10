import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiContractsSource } from "@/features/contracts/api/contracts-source";
import { contractsQueryOptions } from "@/features/contracts/queries/contracts-queries";
import {
  customerListItemFixture,
  customerRecordFixture,
} from "@/features/customer-lookup/__tests__/customer-fixtures";
import { createApiHistoryLoadSource } from "@/features/history-load/api/history-load-source";
import { historyLoadReportQueryOptions } from "@/features/history-load/queries/history-load-queries";
import { createApiSalesDashboardSource } from "@/features/sales-dashboard/api/sales-dashboard-source";
import { overdueCustomersQueryOptions } from "@/features/sales-dashboard/queries/sales-dashboard-queries";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import {
  keepPortalMenuOpen,
  openAccount,
  portalMenu,
} from "@/shared/testing/portal-shell";

import { portalRoutes } from "./router";
import { endRejectedSession } from "./session/end-rejected-session";
import { PortalClientsContext } from "./session/portal-clients";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

const dashboardSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const customerSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const historySource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const contractsSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const churnRiskSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const usersSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));
const metricsSource = vi.hoisted(() => ({
  kind: "example" as "example" | "api",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_SALES_DASHBOARD_SOURCE() {
        return dashboardSource.kind;
      },
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return customerSource.kind;
      },
      get VITE_HISTORY_LOAD_SOURCE() {
        return historySource.kind;
      },
      get VITE_CONTRACTS_SOURCE() {
        return contractsSource.kind;
      },
      get VITE_CHURN_RISK_SOURCE() {
        return churnRiskSource.kind;
      },
      get VITE_USERS_SOURCE() {
        return usersSource.kind;
      },
      get VITE_MONITORING_METRICS_SOURCE() {
        return metricsSource.kind;
      },
      VITE_ORDERS_SOURCE: "example",
    },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  dashboardSource.kind = "example";
  customerSource.kind = "example";
  historySource.kind = "example";
  contractsSource.kind = "example";
  churnRiskSource.kind = "example";
  usersSource.kind = "example";
  metricsSource.kind = "example";
});

const apiOrigin = "http://localhost:3001";
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const churnRiskUrl = `${apiOrigin}/api/v1/churn-risk`;
const customerRecordUrl = `${apiOrigin}/api/v1/customers/EX-C-9001`;
const customerRecentUrl = `${apiOrigin}/api/v1/customers/recent`;

const cases = [
  {
    role: "SELLER",
    email: "patricia@example.test",
    landing: "/clientes",
    title: "Clientes",
    menu: [
      ["Clientes", "/clientes"],
      ["Meus pedidos", "/pedidos"],
      ["Triagem", "/triagem"],
      ["Documentos encaminhados", "/documentos-encaminhados"],
      ["Clientes em risco", "/clientes-em-risco"],
      ["Clientes em atraso", "/clientes-em-atraso"],
    ],
  },
  {
    role: "MANAGER",
    email: "fernanda@example.test",
    landing: "/painel",
    title: "Painel",
    menu: [
      ["Painel", "/painel"],
      ["Métricas", "/metricas"],
      ["Pedidos", "/pedidos"],
      ["Clientes", "/clientes"],
      ["Clientes em risco", "/clientes-em-risco"],
      ["Triagem", "/triagem"],
      ["Documentos encaminhados", "/documentos-encaminhados"],
      ["Contratos", "/contratos"],
      ["Fila do financeiro", "/fila-do-financeiro"],
    ],
  },
  {
    role: "FINANCE",
    email: "financeiro@example.test",
    landing: "/painel",
    title: "Painel",
    menu: [
      ["Clientes", "/clientes"],
      ["Pedidos", "/pedidos"],
      ["Painel", "/painel"],
      ["Fila do financeiro", "/fila-do-financeiro"],
      ["Documentos encaminhados", "/documentos-encaminhados"],
    ],
  },
  {
    role: "ADMIN",
    email: "admin@example.test",
    landing: "/usuarios",
    title: "Usuários",
    menu: [
      ["Usuários", "/usuarios"],
      ["Carga do histórico", "/carga-do-historico"],
      ["Sincronização", "/sincronizacao"],
    ],
  },
] as const;

// Destinations with content of their own, which is all of them
// (portal-navigation, add-sales-dashboard, add-document-triage,
// erp-sync-status, add-contracts-list, add-churn-risk-portal, add-user-list).
const pagesWithContent = new Set([
  "/pedidos",
  "/painel",
  "/metricas",
  "/clientes",
  "/clientes-em-atraso",
  "/clientes-em-risco",
  "/triagem",
  "/carga-do-historico",
  "/sincronizacao",
  "/contratos",
  "/fila-do-financeiro",
  "/usuarios",
  "/documentos-encaminhados",
]);

type TestUser = Pick<(typeof cases)[number], "email" | "role">;

function tokenFor(user: TestUser) {
  return `token-${user.role.toLowerCase()}`;
}

// The keys the denied pages would create in API mode, from the features'
// own query options. Building them sends no request.
const sellerOverdueQueryKey = overdueCustomersQueryOptions(
  createApiSalesDashboardSource(createApiClient({ baseUrl: apiOrigin })),
  "own",
).queryKey;
const historyLoadReportQueryKey = historyLoadReportQueryOptions(
  createApiHistoryLoadSource(createApiClient({ baseUrl: apiOrigin })),
).queryKey;

// Mounts the production route tree with a session the API already confirmed,
// so the guard renders the layout without a new GET /api/v1/auth/me.
function renderPortal(
  user: TestUser,
  path = "/",
  queryClient = createQueryClient(),
) {
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  queryClient.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    ...user,
  });
  writeSessionToken(tokenFor(user));
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
      onUnauthorized: () =>
        endRejectedSession({ queryClient, navigate: router.navigate }),
    }),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

function renderVisitor(path: string) {
  const queryClient = createQueryClient();
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}

afterEach(() => sessionStorage.clear());

/** The dashboard's level-1 heading greets by the hour in Recife. */
const GREETING = /^(Bom dia|Boa tarde|Boa noite)$/;

describe("application router", () => {
  it.each(cases)("opens the landing page and menu for $role", async (user) => {
    const router = renderPortal(user);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: user.landing === "/painel" ? GREETING : user.title,
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(user.landing);

    expect(portalMenu().getByText(user.email)).toBeInTheDocument();
    expect(await openAccount()).toBeInTheDocument();

    const menu = screen.getByRole("navigation", { name: "Menu principal" });
    const links = within(menu).getAllByRole("link");
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(user.menu);
    expect(
      within(menu).getByRole("link", { name: user.title }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each([cases[0], cases[1], cases[2]])(
    "opens the customer record for $role with its server-provided credit and order restriction",
    async (user) => {
      renderPortal(user, "/clientes/EX-C-9001");

      const main = screen.getByRole("main");
      expect(
        await within(main).findByRole("heading", {
          level: 1,
          name: "Obras Pitanga Ltda",
        }),
      ).toBeInTheDocument();
      expect(
        within(main).getByRole("link", { name: "Voltar para Clientes" }),
      ).toHaveAttribute("href", "/clientes");
      expect(
        within(
          screen.getByRole("navigation", { name: "Menu principal" }),
        ).getByRole("link", { name: "Clientes" }),
      ).toHaveAttribute("aria-current", "page");
      expect(main).toHaveTextContent("Limite disponível");
      expect(main).toHaveTextContent("R$ 50.000,00");
      expect(main).toHaveTextContent("R$ 18.000,00");
      expect(main).toHaveTextContent("R$ 6.000,00");
      expect(main).toHaveTextContent("R$ 26.000,00");
      expect(main).toHaveTextContent("12 dias");
      const newOrder = within(main).getByRole("button", {
        name: "+ Novo pedido",
      });
      expect(newOrder).toHaveAttribute("aria-disabled", "true");
      // Unavailable is drawn muted, never as the filled primary action.
      expect(newOrder).toHaveClass("bg-surface-alt", "text-ink-muted");
      expect(newOrder).not.toHaveClass("bg-azul");
      expect(main).toHaveTextContent(
        "Novo pedido indisponível: o cliente tem títulos vencidos.",
      );
      expect(within(main).getByRole("note")).toHaveTextContent(
        "Dados de exemplo",
      );
    },
  );

  it("shows a Títulos vencidos badge beside the status only when the record has overdue titles", async () => {
    renderPortal(cases[0], "/clientes/EX-C-9001");
    const main = screen.getByRole("main");
    await within(main).findByRole("heading", {
      level: 1,
      name: "Obras Pitanga Ltda",
    });
    const status = within(main).getByText("Ativo", { selector: "span" });
    const badge = within(main).getByText("Títulos vencidos", {
      selector: "span",
    });
    expect(badge.parentElement?.parentElement).toBe(
      status.parentElement?.parentElement,
    );
    expect(
      badge.parentElement?.querySelector("svg[aria-hidden=true]"),
    ).toHaveAttribute("data-icon", "alert");

    cleanup();
    renderPortal(cases[0], "/clientes/EX-C-9005");
    await screen.findByRole("heading", {
      level: 1,
      name: "Oficina Cambará Ltda",
    });
    expect(
      screen.queryByText("Títulos vencidos", { selector: "span" }),
    ).not.toBeInTheDocument();
  });

  it("returns from a record to the same customer search by the back link and the browser back button", async () => {
    const router = renderPortal(cases[0], "/clientes");
    const user = userEvent.setup();
    await user.type(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
      "pitanga",
    );
    await user.click(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    );
    const back = await screen.findByRole("link", {
      name: "Voltar para Clientes",
    });
    expect(back).toHaveAttribute("href", "/clientes");

    await user.click(back);
    expect(router.state.location.pathname).toBe("/clientes");
    expect(router.state.location.search).toBe("");
    expect(
      screen.getByRole("searchbox", { name: "Buscar cliente" }),
    ).toHaveValue("pitanga");
    await user.click(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    );
    await screen.findByRole("heading", {
      level: 1,
      name: "Obras Pitanga Ltda",
    });

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/clientes");
    expect(router.state.location.search).toBe("");
    expect(
      screen.getByRole("searchbox", { name: "Buscar cliente" }),
    ).toHaveValue("pitanga");
    expect(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    ).toBeVisible();
  });

  it("returns to the scroll position and the opened customer by the back link and the browser back button", async () => {
    const router = renderPortal(cases[0], "/clientes");
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, "scrollTo");
    await user.type(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
      "pitanga",
    );
    vi.spyOn(window, "scrollY", "get").mockReturnValue(480);
    await user.click(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    );
    await user.click(
      await screen.findByRole("link", { name: "Voltar para Clientes" }),
    );
    expect(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    ).toHaveFocus();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 480, left: 0 });
    expect(router.state.location.search).toBe("");

    scrollTo.mockClear();
    await user.click(screen.getByRole("link", { name: "Obras Pitanga Ltda" }));
    await screen.findByRole("heading", {
      level: 1,
      name: "Obras Pitanga Ltda",
    });
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/clientes");
    expect(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    ).toHaveFocus();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ top: 480, left: 0 });
  });

  it.each(["back link", "browser back"])(
    "returns to an empty search from a recent customer via %s",
    async (returnMethod) => {
      customerSource.kind = "api";
      server.use(
        http.get(customerRecentUrl, () =>
          HttpResponse.json({ customers: [customerListItemFixture()] }),
        ),
        http.get(customerRecordUrl, () =>
          HttpResponse.json(customerRecordFixture()),
        ),
      );
      const router = renderPortal(cases[0], "/clientes");
      const user = userEvent.setup();
      const recent = await screen.findByRole("region", { name: "Recentes" });
      await user.click(
        await within(recent).findByRole("link", { name: "Obras Pitanga Ltda" }),
      );
      await screen.findByRole("heading", {
        level: 1,
        name: "Obras Pitanga Ltda",
      });
      expect(router.state.location.state).toBeNull();
      if (returnMethod === "back link") {
        await user.click(
          screen.getByRole("link", { name: "Voltar para Clientes" }),
        );
      } else {
        await act(() => router.navigate(-1));
      }
      expect(
        router.state.location.pathname + router.state.location.search,
      ).toBe("/clientes");
      expect(router.state.location.state).toBeNull();
      expect(screen.getByRole("searchbox")).toHaveValue("");
      expect(
        await screen.findByRole("region", { name: "Recentes" }),
      ).toBeVisible();
      // Only the menu keeps its own preference; nothing of the search.
      expect(
        Object.keys(localStorage).filter((key) => key !== "distrilux.menu"),
      ).toEqual([]);
      expect(Object.keys(sessionStorage)).toEqual(["distrilux-session-token"]);
    },
  );

  it("never shows user A's search or recent customers to user B in the same tab", async () => {
    customerSource.kind = "api";
    const customerRequests: string[] = [];
    const recentAuthorizations: (string | null)[] = [];
    const recentA = "Carteira recente de A";
    const recentB = "Carteira recente de B";
    const replyToB = Promise.withResolvers<void>();
    const userB = {
      id: "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e",
      email: "fernanda.b@example.test",
      // Another landing page, so going back mounts the customer list afresh.
      role: "MANAGER",
    };
    server.use(
      http.get(customerRecentUrl, async ({ request }) => {
        const authorization = request.headers.get("authorization");
        recentAuthorizations.push(authorization);
        const isUserB = authorization === "Bearer token-user-b";
        if (isUserB) await replyToB.promise;
        return HttpResponse.json({
          customers: [
            {
              ...customerListItemFixture(),
              companyName: isUserB ? recentB : recentA,
            },
          ],
        });
      }),
      http.get(`${apiOrigin}/api/v1/customers`, ({ request }) => {
        customerRequests.push(request.url);
        return HttpResponse.json({ customers: [customerListItemFixture()] });
      }),
      http.get(customerRecordUrl, ({ request }) => {
        customerRequests.push(request.url);
        return HttpResponse.json(customerRecordFixture());
      }),
      http.post(
        `${apiOrigin}/api/v1/auth/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post(`${apiOrigin}/api/v1/auth/login`, () =>
        HttpResponse.json({ token: "token-user-b", user: userB }),
      ),
      http.get(`${apiOrigin}/api/v1/auth/me`, () => HttpResponse.json(userB)),
    );
    const router = renderPortal(cases[0], "/clientes");
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, "scrollTo");

    // User A searches, opens a record and signs out from it.
    expect(await screen.findByRole("link", { name: recentA })).toBeVisible();
    await user.type(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
      "pitanga",
    );
    await user.click(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    );
    await screen.findByRole("heading", {
      level: 1,
      name: "Obras Pitanga Ltda",
    });
    await user.click(await openAccount());
    await screen.findByRole("heading", { name: "Entrar" });

    // User B signs in in the same tab and goes back.
    await user.type(screen.getByLabelText("E-mail"), userB.email);
    await user.type(
      screen.getByLabelText("Senha", { exact: true }),
      "senha-do-bruno",
    );
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: GREETING }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/painel");
    customerRequests.length = 0;
    scrollTo.mockClear();

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/clientes");
    expect(
      (router.state.location.state as { userId?: string } | null)?.userId,
    ).toBe("3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70");
    expect(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
    ).toHaveValue("");
    try {
      await waitFor(() =>
        expect(recentAuthorizations).toEqual([
          "Bearer token-seller",
          "Bearer token-user-b",
        ]),
      );
      expect(screen.queryByText(recentA)).not.toBeInTheDocument();
    } finally {
      replyToB.resolve();
    }
    expect(await screen.findByRole("link", { name: recentB })).toBeVisible();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).not.toHaveTextContent("pitanga");
    expect(customerRequests).toEqual([]);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("never puts the customer search in the address while typing or opening a record", async () => {
    const router = renderPortal(cases[0], "/clientes");
    const user = userEvent.setup();
    const addresses: string[] = [];
    const stop = router.subscribe((state) => {
      addresses.push(
        `${state.location.pathname}${state.location.search}${state.location.hash}`,
      );
    });
    await user.type(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
      "pitanga",
    );
    await user.click(
      await screen.findByRole("link", { name: "Obras Pitanga Ltda" }),
    );
    await user.click(
      await screen.findByRole("link", { name: "Voltar para Clientes" }),
    );
    stop();
    expect(addresses.length).toBeGreaterThan(0);
    for (const address of addresses) {
      expect(address).not.toMatch(/pitanga|busca/i);
    }
    expect(Object.keys(localStorage)).toEqual(["distrilux.menu"]);
  });

  it("opens a record directly with a back link to the empty customer list", async () => {
    const router = renderPortal(cases[0], "/clientes/EX-C-9001");
    const back = await screen.findByRole("link", {
      name: "Voltar para Clientes",
    });
    expect(back).toHaveAttribute("href", "/clientes");
    await userEvent.click(back);
    expect(router.state.location.state).toBeNull();
    expect(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
    ).toHaveValue("");
  });

  it("replaces the list entry while typing instead of adding history entries", async () => {
    const router = renderPortal(cases[0], "/clientes-em-atraso");
    await act(() => router.navigate("/clientes"));
    await userEvent.type(
      await screen.findByRole("searchbox", { name: "Buscar cliente" }),
      "pitanga",
    );
    expect(router.state.location.search).toBe("");
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/clientes-em-atraso");
  });

  it("follows the menu link back to an empty customer search", async () => {
    const router = renderPortal(cases[0], "/clientes");
    const search = await screen.findByRole("searchbox", {
      name: "Buscar cliente",
    });
    await userEvent.type(search, "pitanga");
    expect(search).toHaveValue("pitanga");
    await userEvent.click(
      within(
        screen.getByRole("navigation", { name: "Menu principal" }),
      ).getByRole("link", { name: "Clientes" }),
    );
    expect(router.state.location.pathname).toBe("/clientes");
    expect(router.state.location.state).toBeNull();
    expect(search).toHaveValue("");
  });

  it.each(["/clientes", "/clientes/EX-C-9001"])(
    "denies ADMIN access to %s without requesting customers in API mode",
    async (path) => {
      customerSource.kind = "api";
      let customerRequests = 0;
      const rejectCustomerRequest = () => {
        customerRequests += 1;
        return new HttpResponse(null, { status: 403 });
      };
      server.use(
        http.get(customerRecentUrl, rejectCustomerRequest),
        http.get(`${apiOrigin}/api/v1/customers`, rejectCustomerRequest),
        http.get(`${apiOrigin}/api/v1/customers/:code`, rejectCustomerRequest),
      );
      renderPortal(cases[3], path);

      const denied = await screen.findByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta página",
      });
      // The shared page heading carries the explanation as its subtitle.
      expect(denied.parentElement?.textContent).toBe(
        "Você não tem acesso a esta páginaO seu perfil não tem acesso a este endereço.",
      );
      expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
      expect(customerRequests).toBe(0);
    },
  );

  it("redirects a visitor from the customer record to sign-in", async () => {
    const router = renderVisitor("/clientes/EX-C-9001");

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/entrar");
  });

  it("treats a trailing slash as the customer list route", async () => {
    renderPortal(cases[0], "/clientes/");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Clientes" }),
    ).toBeInTheDocument();
  });

  it("shows the available amount exactly as received and keeps civil dates", async () => {
    customerSource.kind = "api";
    const record = {
      ...customerRecordFixture(),
      availableCents: 1,
      overdueReceivables: [
        {
          number: 900007,
          amountCents: 600_000,
          dueOn: "2026-12-01",
          daysOverdue: 1,
        },
        {
          number: 900008,
          amountCents: 100,
          dueOn: "2026-11-30",
          daysOverdue: 12,
        },
      ],
    };
    server.use(http.get(customerRecordUrl, () => HttpResponse.json(record)));
    renderPortal(cases[1], "/clientes/EX-C-9001");

    const main = screen.getByRole("main");
    expect(await within(main).findByText("R$ 0,01")).toBeVisible();
    // The day the record refers to, not today.
    expect(
      within(main).getByText("Cadastro · situação em 29/11"),
    ).toBeVisible();
    expect(main).toHaveTextContent("01/12/2026");
    expect(main).toHaveTextContent("30/11/2026");
    expect(main).toHaveTextContent("1 dia");
    expect(main).not.toHaveTextContent("R$ 26.000,00");
    expect(within(main).getByText("EX-C-9001")).toHaveClass("tabular-nums");
    expect(within(main).getByText("12.345.678/0001-90")).toHaveClass(
      "tabular-nums",
    );
    expect(within(main).getByText("900007")).toHaveClass("tabular-nums");
    const credit = within(main).getByRole("region", {
      name: "Limite disponível",
    });
    expect(
      Array.from(credit.querySelectorAll("dt"), (item) => item.textContent),
    ).toEqual([
      "Limite de crédito",
      "− Em aberto",
      "− Vencido",
      "= Disponível",
    ]);
    for (const money of credit.querySelectorAll("dd"))
      expect(money).toHaveClass("tabular-nums");
    for (const label of [
      "Segmento",
      "Cidade/UF",
      "Vendedor",
      "Status",
      "Título",
      "Vencimento",
      "Dias de atraso",
      "Valor",
    ]) {
      expect(
        within(main).getAllByText(label, { exact: true }).length,
      ).toBeGreaterThan(0);
    }
    expect(main).toHaveTextContent("Construção");
    expect(main).toHaveTextContent("Recife/PE");
    expect(main).toHaveTextContent("Marina Teixeira");
    expect(within(main).getByText("R$ 0,01")).toHaveClass("tabular-nums");
  });

  it("shows a negative available amount without recalculating it", async () => {
    customerSource.kind = "api";
    server.use(
      http.get(customerRecordUrl, () =>
        HttpResponse.json({
          ...customerRecordFixture(),
          availableCents: -50_000,
        }),
      ),
    );
    renderPortal(cases[1], "/clientes/EX-C-9001");

    expect(
      await within(screen.getByRole("main")).findByText("−R$ 500,00"),
    ).toBeVisible();
  });

  it("shows a former seller's paid title without credit, overdue details or an order action", async () => {
    customerSource.kind = "api";
    server.use(
      http.get(customerRecordUrl, () =>
        HttpResponse.json({
          ...customerRecordFixture(),
          seller: "Nilo Serafim",
          access: "FORMER_SELLER",
          titles: [
            {
              number: 9_900_009,
              amountCents: 800_000,
              issuedOn: "2026-11-17",
              dueOn: "2026-12-17",
              paidOn: "2026-11-27",
            },
          ],
          creditLimitCents: null,
          openCents: null,
          overdueCents: null,
          availableCents: null,
          overdueReceivables: null,
          newOrder: null,
        }),
      ),
    );
    renderPortal(cases[0], "/clientes/EX-C-9001");
    const main = screen.getByRole("main");
    expect(
      await within(main).findByText(
        /Este cliente agora é atendido por Nilo Serafim/,
      ),
    ).toBeVisible();
    expect(
      within(main).getByRole("region", { name: /^Títulos$/ }),
    ).toHaveTextContent("Pago em 27/11/2026");
    expect(
      within(main).queryByRole("region", { name: "Limite disponível" }),
    ).not.toBeInTheDocument();
    expect(
      within(main).queryByRole("region", { name: "Títulos vencidos" }),
    ).not.toBeInTheDocument();
    expect(
      within(main).queryByRole("button", { name: "+ Novo pedido" }),
    ).not.toBeInTheDocument();
    expect(
      within(main).queryByText(/Pedido bloqueado:/),
    ).not.toBeInTheDocument();
  });

  it.each([
    {
      label: "overdue title",
      record: customerRecordFixture(),
      reasons: ["Novo pedido indisponível: o cliente tem títulos vencidos."],
    },
    {
      label: "blocked status",
      record: {
        ...customerRecordFixture(),
        status: "BLOQUEADO",
        overdueReceivables: [],
        overdueCents: 0,
        newOrder: { allowed: false, reasons: ["CUSTOMER_BLOCKED"] },
      },
      reasons: ["Novo pedido indisponível: cliente Bloqueado no ERP."],
    },
    {
      label: "inactive status",
      record: {
        ...customerRecordFixture(),
        status: "INATIVO",
        overdueReceivables: [],
        overdueCents: 0,
        newOrder: { allowed: false, reasons: ["CUSTOMER_INACTIVE"] },
      },
      reasons: ["Novo pedido indisponível: cliente Inativo no ERP."],
    },
    {
      label: "combined overdue and blocked reasons",
      record: {
        ...customerRecordFixture(),
        status: "BLOQUEADO",
        newOrder: {
          allowed: false,
          reasons: ["OVERDUE_RECEIVABLES", "CUSTOMER_BLOCKED"],
        },
      },
      reasons: [
        "Novo pedido indisponível: o cliente tem títulos vencidos.",
        "Novo pedido indisponível: cliente Bloqueado no ERP.",
      ],
    },
  ])("keeps new order unavailable for $label", async ({ record, reasons }) => {
    customerSource.kind = "api";
    let requests = 0;
    server.use(
      http.get(customerRecordUrl, () => {
        requests += 1;
        return HttpResponse.json(record);
      }),
    );
    const router = renderPortal(cases[1], "/clientes/EX-C-9001");

    const main = screen.getByRole("main");
    const button = await within(main).findByRole("button", {
      name: "+ Novo pedido",
    });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("disabled");
    expect(button).toHaveAccessibleDescription(reasons.join(" "));
    for (const reason of reasons) expect(main).toHaveTextContent(reason);
    for (const reason of reasons)
      expect(main).toHaveTextContent(
        reason.replace("Novo pedido indisponível:", "Pedido bloqueado:"),
      );
    expect(main).not.toHaveTextContent(
      "A montagem de pedido chega na versão de 07/12",
    );
    await userEvent.click(button);
    expect(router.state.location.pathname).toBe("/clientes/EX-C-9001");
    expect(requests).toBe(1);
  });

  it("keeps an eligible customer's order button unavailable to managers", async () => {
    customerSource.kind = "api";
    const record = {
      ...customerRecordFixture(),
      overdueCents: 0,
      availableCents: 3_200_000,
      overdueReceivables: [],
      newOrder: { allowed: true, reasons: [] },
    };
    server.use(http.get(customerRecordUrl, () => HttpResponse.json(record)));
    renderPortal(cases[1], "/clientes/EX-C-9001");

    const button = await within(screen.getByRole("main")).findByRole("button", {
      name: "+ Novo pedido",
    });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(
      "Somente vendedores podem iniciar pedidos.",
    );
    await userEvent.click(button);
    expect(
      screen.queryByText(/Novo pedido indisponível:/),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).queryByText(/Pedido bloqueado:/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Obras Pitanga Ltda" }),
    ).toBeVisible();
  });

  it("reuses the mounted record cache after navigating back to the list", async () => {
    customerSource.kind = "api";
    let requests = 0;
    server.use(
      http.get(customerRecordUrl, () => {
        requests += 1;
        return HttpResponse.json(customerRecordFixture());
      }),
    );
    const router = renderPortal(cases[1], "/clientes/EX-C-9001");
    await screen.findByRole("heading", { name: "Obras Pitanga Ltda" });
    await userEvent.click(
      screen.getByRole("link", { name: "Voltar para Clientes" }),
    );
    await screen.findByRole("heading", { name: "Clientes" });
    await router.navigate("/clientes/EX-C-9001");
    expect(
      await screen.findByRole("heading", { name: "Obras Pitanga Ltda" }),
    ).toBeVisible();
    expect(requests).toBe(1);
  });

  it.each([
    ["MANAGER", 403, "Você não tem acesso a este cliente."],
    // The API answers a seller 404 for another seller's customer, as for a
    // missing one, so the seller's copy holds for both and reveals neither.
    ["SELLER", 404, "Cliente não encontrado na sua carteira."],
    // Managers and finance see every portfolio: their 404 is a missing code.
    ["MANAGER", 404, "Cliente não encontrado."],
    ["FINANCE", 404, "Cliente não encontrado."],
    ["MANAGER", 400, "Cliente não encontrado."],
  ] as const)(
    "shows the specific customer message to %s for HTTP %i",
    async (role, status, copy) => {
      customerSource.kind = "api";
      const requests: string[] = [];
      server.use(
        http.get(customerRecordUrl, ({ request }) => {
          requests.push(request.url);
          return HttpResponse.json({}, { status });
        }),
      );
      const user = cases.find((entry) => entry.role === role);
      if (!user) throw new Error(`No test user for ${role}`);
      renderPortal(user, "/clientes/EX-C-9001");

      expect(await screen.findByText(copy)).toBeVisible();
      expect(screen.queryByText("Limite disponível")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Tentar novamente" }),
      ).not.toBeInTheDocument();
      expect(requests).toEqual([customerRecordUrl]);
    },
  );

  it.each([
    [403, "Você não tem acesso a este cliente."],
    [404, "Cliente não encontrado."],
    [500, "Não foi possível carregar os dados."],
  ])(
    "keeps a page heading and a way back when the record fails with HTTP %i",
    async (status, copy) => {
      customerSource.kind = "api";
      server.use(
        http.get(customerRecordUrl, () => HttpResponse.json({}, { status })),
      );
      const router = renderPortal(cases[1], "/clientes/EX-C-9001");

      const main = screen.getByRole("main");
      expect(await within(main).findByText(copy)).toBeVisible();
      expect(
        within(main)
          .queryAllByRole("heading", { level: 1 })
          .map((heading) => heading.textContent),
      ).toEqual(["Ficha do cliente"]);
      const back = within(main).getByRole("link", {
        name: "Voltar para Clientes",
      });
      expect(back).toHaveAttribute("href", "/clientes");
      await userEvent.click(back);
      expect(router.state.location.pathname).toBe("/clientes");
    },
  );

  it("keeps one heading and one way back from loading to the loaded record", async () => {
    customerSource.kind = "api";
    let release: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(customerRecordUrl, async () => {
        await pending;
        return HttpResponse.json(customerRecordFixture());
      }),
    );
    try {
      renderPortal(cases[1], "/clientes/EX-C-9001");
      const main = screen.getByRole("main");
      const headings = () =>
        within(main)
          .queryAllByRole("heading", { level: 1 })
          .map((heading) => heading.textContent);
      expect(await within(main).findByText("Carregando…")).toBeVisible();
      expect(headings()).toEqual(["Ficha do cliente"]);
      expect(
        within(main).getByRole("link", { name: "Voltar para Clientes" }),
      ).toHaveAttribute("href", "/clientes");
      release();
      expect(
        await within(main).findByRole("heading", {
          level: 1,
          name: "Obras Pitanga Ltda",
        }),
      ).toBeVisible();
      expect(headings()).toEqual(["Obras Pitanga Ltda"]);
      expect(
        within(main).getAllByRole("link", { name: "Voltar para Clientes" }),
      ).toHaveLength(1);
    } finally {
      release();
    }
  });

  it("rejects an inconsistent record without rendering customer figures", async () => {
    customerSource.kind = "api";
    server.use(
      http.get(customerRecordUrl, () =>
        HttpResponse.json({
          ...customerRecordFixture(),
          newOrder: { allowed: true, reasons: ["OVERDUE_RECEIVABLES"] },
        }),
      ),
    );
    renderPortal(cases[1], "/clientes/EX-C-9001");

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    expect(screen.queryByText("Limite disponível")).not.toBeInTheDocument();
    expect(screen.queryByText("R$ 50.000,00")).not.toBeInTheDocument();
  });

  it.each([
    [
      "invalid civil date",
      {
        ...customerRecordFixture(),
        overdueReceivables: [
          {
            number: 901,
            amountCents: 600000,
            daysOverdue: 12,
            dueOn: "29/11/2026",
          },
        ],
      },
    ],
    [
      "fractional credit",
      { ...customerRecordFixture(), creditLimitCents: 1.5 },
    ],
    ["missing order data", { ...customerRecordFixture(), newOrder: undefined }],
    [
      "former seller with credit",
      {
        ...customerRecordFixture(),
        access: "FORMER_SELLER",
        titles: [],
        openCents: null,
        overdueCents: null,
        availableCents: null,
        overdueReceivables: null,
        newOrder: null,
      },
    ],
    [
      "blocked customer marked allowed",
      {
        ...customerRecordFixture(),
        status: "BLOQUEADO",
        newOrder: { allowed: true, reasons: [] },
      },
    ],
    [
      "inactive reason on active customer",
      {
        ...customerRecordFixture(),
        newOrder: { allowed: false, reasons: ["CUSTOMER_INACTIVE"] },
      },
    ],
    [
      "overdue title without reason",
      { ...customerRecordFixture(), newOrder: { allowed: true, reasons: [] } },
    ],
  ])("renders only a generic error for %s", async (_label, invalidRecord) => {
    customerSource.kind = "api";
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(
      (method) => vi.spyOn(console, method),
    );
    let requests = 0;
    server.use(
      http.get(customerRecordUrl, () => {
        requests += 1;
        return HttpResponse.json(invalidRecord);
      }),
    );
    try {
      renderPortal(cases[1], "/clientes/EX-C-9001");
      expect(
        await screen.findByText("Não foi possível carregar os dados."),
      ).toBeVisible();
      expect(screen.queryByText("Limite disponível")).not.toBeInTheDocument();
      expect(screen.queryByText("Obras Pitanga Ltda")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "+ Novo pedido" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText("A montagem de pedido chega na versão de 07/12"),
      ).not.toBeInTheDocument();
      expect(requests).toBe(1);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });

  it("shows no overdue table when the customer has no overdue titles", async () => {
    customerSource.kind = "api";
    server.use(
      http.get(customerRecordUrl, () =>
        HttpResponse.json({
          ...customerRecordFixture(),
          overdueCents: 0,
          overdueReceivables: [],
          availableCents: 3_200_000,
          newOrder: { allowed: true, reasons: [] },
        }),
      ),
    );
    renderPortal(cases[1], "/clientes/EX-C-9001");

    expect(await screen.findByText("Nenhum título vencido.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows not found, without retry, for a 65-character code the API rejects", async () => {
    customerSource.kind = "api";
    const code = "C".padEnd(65, "9");
    const requestUrls: string[] = [];
    server.use(
      http.get(`${apiOrigin}/api/v1/customers/:code`, ({ request }) => {
        requestUrls.push(request.url);
        return HttpResponse.json({}, { status: 400 });
      }),
    );
    renderPortal(cases[1], `/clientes/${code}`);

    expect(await screen.findByText("Cliente não encontrado.")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).not.toBeInTheDocument();
    expect(requestUrls).toHaveLength(1);
    expect(screen.queryByText("Limite disponível")).not.toBeInTheDocument();
  });

  it("retries a record HTTP 500 failure and then renders the record", async () => {
    customerSource.kind = "api";
    let requests = 0;
    server.use(
      http.get(customerRecordUrl, () => {
        requests += 1;
        return requests <= 2
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json(customerRecordFixture());
      }),
    );
    renderPortal(cases[1], "/clientes/EX-C-9001");

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Obras Pitanga Ltda" }),
    ).toBeVisible();
    expect(requests).toBe(3);
  });

  it("shows a retryable error after a record network failure", async () => {
    customerSource.kind = "api";
    let requests = 0;
    server.use(
      http.get(customerRecordUrl, () => {
        requests += 1;
        return requests <= 2
          ? HttpResponse.error()
          : HttpResponse.json(customerRecordFixture());
      }),
    );
    renderPortal(cases[1], "/clientes/EX-C-9001");

    expect(
      await screen.findByText("Não foi possível carregar os dados."),
    ).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Obras Pitanga Ltda" }),
    ).toBeVisible();
    expect(requests).toBe(3);
  });

  it.each(cases)("offers an available Sair control to $role", async (user) => {
    renderPortal(user);

    const signOut = await openAccount();
    expect(signOut).toBeEnabled();
    expect(signOut).not.toHaveAttribute("aria-disabled");
  });

  it.each(cases)("signs $role out from Sair", async (user) => {
    const logouts: (string | null)[] = [];
    server.use(
      http.post(`${apiOrigin}/api/v1/auth/logout`, ({ request }) => {
        logouts.push(request.headers.get("authorization"));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const router = renderPortal(user);

    await userEvent.click(await openAccount());

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(logouts).toEqual([`Bearer ${tokenFor(user)}`]);
    expect(readSessionToken()).toBeNull();
  });

  describe.each(cases)("destinations for $role", (user) => {
    const destinations = user.menu.map(([title, path]) => ({ title, path }));

    it.each(destinations)("opens $title at $path", async ({ title, path }) => {
      const router = renderPortal(user, user.landing);
      const menu = await screen.findByRole("navigation", {
        name: "Menu principal",
      });

      await userEvent.click(within(menu).getByRole("link", { name: title }));

      const content = screen.getByRole("main");
      const heading = await within(content).findByRole("heading", {
        level: 1,
        name:
          path === "/painel"
            ? GREETING
            : path === "/metricas"
              ? "Métricas de acompanhamento"
              : title,
      });
      if (path !== "/painel") expect(content).toHaveTextContent(title);
      if (path === "/clientes") {
        expect(heading).toHaveTextContent("Clientes");
        expect(content).toHaveTextContent(
          "Busque um cliente para ver a ficha, o limite disponível e os títulos vencidos.",
        );
      }
      if (path === "/contratos") {
        expect(
          await within(content).findByRole("table", { name: "Contratos" }),
        ).toBeInTheDocument();
        expect(
          within(content).getByText(
            /^Contratos · situação em \d{2}\/\d{2}\/\d{4}$/,
          ),
        ).toBeInTheDocument();
      }
      if (path === "/usuarios") {
        expect(content).toHaveTextContent("Administração · acessos");
        expect(content).toHaveTextContent(
          "Quem pode entrar no portal e com qual perfil.",
        );
        expect(
          await within(content).findByRole("table", {
            name: "Usuários do portal",
          }),
        ).toBeInTheDocument();
      }
      if (!pagesWithContent.has(path)) {
        expect(content.textContent).toBe(heading.textContent);
      }
      expect(router.state.location.pathname).toBe(path);
    });
  });

  it.each([cases[0], cases[1]])(
    "opens the at-risk customers address directly for $role",
    (user) => {
      renderPortal(user, "/clientes-em-risco");

      expect(
        within(screen.getByRole("main")).getByRole("heading", {
          level: 1,
          name: "Clientes em risco",
        }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Clientes em risco" }),
      ).toHaveAttribute("aria-current", "page");
    },
  );

  it.each([
    { ...cases[0], restrictedPath: "/usuarios", destinationTitle: "Usuários" },
    { ...cases[0], restrictedPath: "/painel", destinationTitle: GREETING },
    {
      ...cases[0],
      restrictedPath: "/contratos",
      destinationTitle: "Contratos",
    },
    ...[cases[0], cases[2], cases[3]].map((user) => ({
      ...user,
      restrictedPath: "/metricas",
      destinationTitle: "Métricas de acompanhamento",
    })),
    ...[cases[0], cases[3]].map((user) => ({
      ...user,
      restrictedPath: "/fila-do-financeiro",
      destinationTitle: "Fila do financeiro",
    })),
    {
      ...cases[2],
      restrictedPath: "/contratos",
      destinationTitle: "Contratos",
    },
    {
      ...cases[3],
      restrictedPath: "/contratos",
      destinationTitle: "Contratos",
    },
    { ...cases[3], restrictedPath: "/pedidos", destinationTitle: "Pedidos" },
    ...[cases[2], cases[3]].map((user) => ({
      ...user,
      restrictedPath: "/clientes-em-risco",
      destinationTitle: "Clientes em risco",
    })),
    ...[cases[1], cases[2], cases[3]].map((user) => ({
      ...user,
      restrictedPath: "/clientes-em-atraso",
      destinationTitle: "Clientes em atraso",
    })),
  ])("keeps the $role menu on the restricted $restrictedPath", (user) => {
    const router = renderPortal(user, user.restrictedPath);
    const content = within(screen.getByRole("main"));

    expect(router.state.location.pathname).toBe(user.restrictedPath);
    expect(
      content.getByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta página",
      }),
    ).toBeInTheDocument();
    expect(
      content.getByText("O seu perfil não tem acesso a este endereço."),
    ).toBeInTheDocument();
    expect(
      content.getByRole("link", { name: "Ir para a página inicial" }),
    ).toHaveAttribute("href", user.landing);
    expect(
      content.queryByRole("heading", { name: user.destinationTitle }),
    ).not.toBeInTheDocument();

    const menu = within(
      screen.getByRole("navigation", { name: "Menu principal" }),
    );
    expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual(
      user.menu.map(([label]) => label),
    );
  });

  it.each([cases[0], cases[2], cases[3]])(
    "sends no metrics request for $role at /metricas",
    async (user) => {
      metricsSource.kind = "api";
      const requests: string[] = [];
      server.use(
        http.get(`${apiOrigin}/api/v1/monitoring-metrics`, ({ request }) => {
          requests.push(request.url);
          return HttpResponse.json({}, { status: 403 });
        }),
      );
      renderPortal(user, "/metricas");

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      expect(requests).toEqual([]);
    },
  );

  it("shows the access-denied state when the server refuses a manager the metrics", async () => {
    metricsSource.kind = "api";
    server.use(
      http.get(`${apiOrigin}/api/v1/monitoring-metrics`, () =>
        HttpResponse.json({}, { status: 403 }),
      ),
    );
    renderPortal(cases[1], "/metricas");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta página",
      }),
    ).toBeInTheDocument();
  });

  it("renders the not-found route in Portuguese", () => {
    renderPortal(cases[0], "/qualquer-coisa");

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Página não encontrada",
    });
    // The shared page heading: eyebrow, title and subtitle.
    expect(heading.parentElement?.textContent).toBe(
      "Erro 404Página não encontradaO endereço solicitado não existe.",
    );
    expect(
      screen.getByRole("link", { name: "Voltar ao início" }),
    ).toHaveAttribute("href", "/");
  });

  it("shows the one-page dashboard to a finance user", async () => {
    renderPortal(cases[2], "/painel");

    for (const name of [
      "Faturamento semana a semana",
      "Hoje · em atraso",
      "Análise de vendas",
      "Clientes em atraso",
      "Evolução mensal",
    ])
      expect(await screen.findByRole("region", { name })).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(
      within(
        await screen.findByRole("region", { name: /^Faturamento · semana de/ }),
      ).getByText(/^R\$ /),
    ).toBeInTheDocument();
  });

  it("ends a rejected monthly detail session and erases its loaded figures", async () => {
    dashboardSource.kind = "api";
    const monthlyUrl = `${apiOrigin}/api/v1/sales-dashboard/monthly-revenue`;
    const detailAuthorizations: (string | null)[] = [];
    server.use(
      http.get(`${apiOrigin}/api/v1/sales-dashboard/weekly-revenue`, () =>
        HttpResponse.json({
          week: { start: "2026-11-23", end: "2026-11-29" },
          previousWeek: { start: "2026-11-16", end: "2026-11-22" },
          totalCents: 10_000,
          previousTotalCents: 0,
          bySeller: [],
          byState: [],
        }),
      ),
      http.get(overdueUrl, () =>
        HttpResponse.json({ asOf: "2026-11-29", customers: [] }),
      ),
      http.get(monthlyUrl, () =>
        HttpResponse.json({
          currentMonth: "2025-01",
          currentMonthPartial: true,
          coverageStart: "2025-01-01",
          historyPending: null,
          months: [
            {
              month: "2025-01",
              totalCents: 12_345_678,
              previousYearCents: null,
            },
          ],
        }),
      ),
      http.get(`${monthlyUrl}/2025-01`, ({ request }) => {
        detailAuthorizations.push(request.headers.get("Authorization"));
        return HttpResponse.json({ status: 401 }, { status: 401 });
      }),
    );
    const queryClient = createQueryClient();
    const router = renderPortal(cases[1], "/painel", queryClient);
    const writes = vi.spyOn(Storage.prototype, "setItem");
    const panel = within(
      await screen.findByRole("region", { name: "Evolução mensal" }),
    );
    const month = await panel.findByRole("button", {
      name: /^jan\/2025, parcial, R\$\s123\.456,78/,
    });
    expect(month).toBeVisible();
    expect(readSessionToken()).toBe(tokenFor(cases[1]));
    await userEvent.click(month);

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(
      screen.queryByRole("region", { name: "Evolução mensal" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/123\.456,78/)).not.toBeInTheDocument();
    expect(
      queryClient.getQueriesData({ queryKey: ["sales-dashboard"] }),
    ).toEqual([]);
    expect(readSessionToken()).toBeNull();
    expect(writes).not.toHaveBeenCalled();
    expect(detailAuthorizations).toEqual(["Bearer token-manager"]);
  });

  describe("overdue customers address with the real API", () => {
    function countOverdueRequests() {
      const requests: string[] = [];
      server.use(
        http.get(overdueUrl, ({ request }) => {
          requests.push(request.url);
          return HttpResponse.json({ asOf: "2026-11-29", customers: [] });
        }),
      );
      return requests;
    }

    it("loads the seller's own list", async () => {
      dashboardSource.kind = "api";
      const requests = countOverdueRequests();
      renderPortal(cases[0], "/clientes-em-atraso");

      expect(
        await screen.findByText("Nenhum cliente em atraso."),
      ).toBeInTheDocument();
      expect(requests).toEqual([overdueUrl]);
    });

    it.each([cases[1], cases[2], cases[3]])(
      "sends no overdue request for $role",
      async (user) => {
        dashboardSource.kind = "api";
        const requests = countOverdueRequests();
        const queryClient = createQueryClient();
        renderPortal(user, "/clientes-em-atraso", queryClient);

        expect(
          await screen.findByRole("heading", {
            level: 1,
            name: "Você não tem acesso a esta página",
          }),
        ).toBeInTheDocument();
        // The denial is committed once its heading is found, and the page
        // creates its query when it mounts: no query means it never asked.
        expect(
          queryClient.getQueryCache().find({ queryKey: sellerOverdueQueryKey }),
        ).toBeUndefined();
        expect(requests).toEqual([]);
      },
    );
  });
});

describe("contracts address with the real API", () => {
  function countContractsRequests() {
    const requests: (string | null)[] = [];
    server.use(
      http.get(contractsUrl, ({ request }) => {
        requests.push(request.headers.get("Authorization"));
        return HttpResponse.json({ asOf: "2026-12-04", contracts: [] });
      }),
    );
    return requests;
  }

  // The key the page would create in API mode, from the feature's own query
  // options. Building it sends no request.
  const contractsQueryKey = contractsQueryOptions(
    createApiContractsSource(createApiClient({ baseUrl: apiOrigin })),
  ).queryKey;

  it("loads the contracts for the manager with the session token", async () => {
    contractsSource.kind = "api";
    const requests = countContractsRequests();
    renderPortal(cases[1], "/contratos");

    expect(
      await screen.findByText("Nenhum contrato cadastrado"),
    ).toBeInTheDocument();
    expect(requests).toEqual([`Bearer ${tokenFor(cases[1])}`]);
  });

  it.each([cases[0], cases[2], cases[3]])(
    "sends no contracts request for $role",
    async (user) => {
      contractsSource.kind = "api";
      const requests = countContractsRequests();
      const queryClient = createQueryClient();
      renderPortal(user, "/contratos", queryClient);

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      // The denial is committed once its heading is found, and the page
      // creates its query when it mounts: no query means it never asked.
      expect(
        queryClient.getQueryCache().find({ queryKey: contractsQueryKey }),
      ).toBeUndefined();
      expect(requests).toEqual([]);
    },
  );
});

describe("history load address with the real API", () => {
  it.each([cases[0], cases[1], cases[2]])(
    "denies $role access without requesting the load report",
    async (user) => {
      historySource.kind = "api";
      const requests: string[] = [];
      server.use(
        http.get(`${apiOrigin}/api/v1/history-load/*`, ({ request }) => {
          requests.push(request.url);
          return new HttpResponse(null, { status: 403 });
        }),
      );
      const queryClient = createQueryClient();
      renderPortal(user, "/carga-do-historico", queryClient);

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      // As above: no report query means the page never asked for it.
      expect(
        queryClient
          .getQueryCache()
          .find({ queryKey: historyLoadReportQueryKey }),
      ).toBeUndefined();
      expect(requests).toEqual([]);
    },
  );

  it("loads the report for ADMIN", async () => {
    historySource.kind = "api";
    const requests: string[] = [];
    server.use(
      http.get(`${apiOrigin}/api/v1/history-load/report`, ({ request }) => {
        requests.push(request.url);
        return HttpResponse.json({ run: null, files: [] });
      }),
    );
    renderPortal(cases[3], "/carga-do-historico");

    expect(
      await screen.findByText("A carga ainda não rodou."),
    ).toBeInTheDocument();
    expect(requests).toEqual([`${apiOrigin}/api/v1/history-load/report`]);
  });
});

describe("at-risk customers address with the real API", () => {
  function countChurnRiskRequests() {
    const requests: (string | null)[] = [];
    server.use(
      http.get(churnRiskUrl, ({ request }) => {
        requests.push(request.headers.get("Authorization"));
        return HttpResponse.json({
          asOf: "2026-12-08",
          source: "model",
          scoredOn: "2026-12-08",
          counts: { high: 1, medium: 0 },
          customers: [
            {
              customerCode: "EX-C-9001",
              companyName: "Obras Pitanga Ltda",
              seller: "Marina Teixeira",
              segment: "Construção",
              band: "high",
              mainReason: "Sem comprar há 75 dias",
              lastPurchaseOn: "2026-09-24",
              revenue12mCents: 24500000,
              contactedAt: null,
            },
          ],
        });
      }),
    );
    return requests;
  }

  it.each([cases[0], cases[1]])(
    "loads the at-risk list for $role with the session token",
    async (user) => {
      churnRiskSource.kind = "api";
      const requests = countChurnRiskRequests();
      renderPortal(user, "/clientes-em-risco");

      expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
      expect(requests).toEqual([`Bearer ${tokenFor(user)}`]);
    },
  );

  it.each([cases[2], cases[3]])(
    "sends no churn-risk request for $role",
    async (user) => {
      churnRiskSource.kind = "api";
      const requests = countChurnRiskRequests();
      const queryClient = createQueryClient();
      renderPortal(user, "/clientes-em-risco", queryClient);

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      expect(
        queryClient.getQueryCache().findAll({ queryKey: ["churn-risk"] }),
      ).toEqual([]);
      expect(requests).toEqual([]);
    },
  );

  it("clears cached churn-risk data on sign-out", async () => {
    churnRiskSource.kind = "api";
    countChurnRiskRequests();
    server.use(
      http.post(
        `${apiOrigin}/api/v1/auth/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const queryClient = createQueryClient();
    renderPortal(cases[1], "/clientes-em-risco", queryClient);

    expect(await screen.findByText("Obras Pitanga Ltda")).toBeInTheDocument();
    expect(
      queryClient.getQueryCache().findAll({ queryKey: ["churn-risk"] }).length,
    ).toBeGreaterThan(0);

    await userEvent.click(await openAccount());
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(
      queryClient.getQueryCache().findAll({ queryKey: ["churn-risk"] }),
    ).toEqual([]);
  });

  it("opens a synthetic customer record from the Ver ficha link in example mode", async () => {
    renderPortal(cases[1], "/clientes-em-risco");

    const link = await screen.findByRole("link", {
      name: /Ver ficha de Obras Pitanga Ltda/,
    });
    await userEvent.click(link);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Obras Pitanga Ltda",
      }),
    ).toBeInTheDocument();
  });
});

describe("sign-in route failure", () => {
  it("shows the portal's Portuguese error page instead of the router default", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const router = createMemoryRouter(portalRoutes, {
      initialEntries: ["/entrar"],
    });

    try {
      // Rendered without the API clients provider, the sign-in page throws.
      render(
        <QueryClientProvider client={createQueryClient()}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      );

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Não foi possível abrir esta página",
        }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(/Unexpected Application Error/),
      ).not.toBeInTheDocument();
    } finally {
      consoleError.mockRestore();
    }
  });
});
