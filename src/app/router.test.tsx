import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { portalRoutes } from "./router";
import { PortalClientsContext } from "./session/portal-clients";

const dashboardSource = vi.hoisted(() => ({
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
    },
  };
});

afterEach(() => {
  dashboardSource.kind = "example";
});

const apiOrigin = "http://localhost:3001";
const overdueUrl = `${apiOrigin}/api/v1/sales-dashboard/overdue-customers`;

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
      ["Clientes", "/clientes"],
      ["Pedidos", "/pedidos"],
      ["Triagem", "/triagem"],
      ["Painel", "/painel"],
      ["Clientes em risco", "/clientes-em-risco"],
      ["Contratos", "/contratos"],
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

// Destinations with content of their own; every other destination is still
// a title-only placeholder (portal-navigation, add-sales-dashboard).
const pagesWithContent = new Set([
  "/painel",
  "/clientes",
  "/clientes-em-atraso",
]);

type TestUser = Pick<(typeof cases)[number], "email" | "role">;

function tokenFor(user: TestUser) {
  return `token-${user.role.toLowerCase()}`;
}

// Mounts the production route tree with a session the API already confirmed,
// so the guard renders the layout without a new GET /api/v1/auth/me.
function renderPortal(user: TestUser, path = "/") {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    ...user,
  });
  writeSessionToken(tokenFor(user));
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

describe("application router", () => {
  it.each(cases)("opens the landing page and menu for $role", async (user) => {
    const router = renderPortal(user);

    expect(
      await screen.findByRole("heading", { level: 1, name: user.title }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(user.landing);

    const header = screen.getByRole("banner");
    expect(within(header).getByText(user.email)).toBeInTheDocument();
    expect(
      within(header).getByRole("button", { name: "Sair" }),
    ).toBeInTheDocument();

    const menu = screen.getByRole("navigation", { name: "Menu principal" });
    const links = within(menu).getAllByRole("link");
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(user.menu);
    expect(
      within(menu).getByRole("link", { name: user.title }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each(cases)("offers an available Sair control to $role", (user) => {
    renderPortal(user);

    const signOut = within(screen.getByRole("banner")).getByRole("button", {
      name: "Sair",
    });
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

    await userEvent.click(
      within(screen.getByRole("banner")).getByRole("button", {
        name: "Sair",
      }),
    );

    expect(
      await screen.findByRole("heading", { name: "Entrar no portal" }),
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
        name: title,
      });
      expect(content).toHaveTextContent(title);
      if (path === "/clientes") {
        expect(heading).toHaveTextContent("Clientes");
        expect(content).toHaveTextContent(
          user.role === "SELLER"
            ? "Mostrando só a sua carteira."
            : "Clientes de todas as carteiras.",
        );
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
    { ...cases[0], restrictedPath: "/painel", destinationTitle: "Painel" },
    {
      ...cases[0],
      restrictedPath: "/contratos",
      destinationTitle: "Contratos",
    },
    {
      ...cases[1],
      restrictedPath: "/fila-do-financeiro",
      destinationTitle: "Fila do financeiro",
    },
    {
      ...cases[2],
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

  it("renders the not-found route in Portuguese", () => {
    renderPortal(cases[0], "/qualquer-coisa");

    expect(
      screen.getByRole("heading", { name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("O endereço solicitado não existe."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voltar ao início" }),
    ).toHaveAttribute("href", "/");
  });

  it("shows the two dashboard tabs to a finance user", async () => {
    renderPortal(cases[2], "/painel");

    expect(
      await screen.findByRole("tab", { name: "Semana" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Clientes em atraso" }),
    ).toBeInTheDocument();
    expect(
      within(
        await screen.findByRole("region", { name: "Faturamento da semana" }),
      ).getByText(/^R\$ /),
    ).toBeInTheDocument();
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
        renderPortal(user, "/clientes-em-atraso");

        expect(
          await screen.findByRole("heading", {
            level: 1,
            name: "Você não tem acesso a esta página",
          }),
        ).toBeInTheDocument();
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(requests).toEqual([]);
      },
    );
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
