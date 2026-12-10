import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContractsPage } from "@/app/routes/contracts-page";
import { PortalClientsContext } from "@/app/session/portal-clients";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { blockLocalStorage } from "@/shared/testing/blocked-local-storage";
import { server } from "@/shared/testing/msw/server";
import {
  accountButton,
  keepPortalMenuOpen,
  openAccount,
  portalMenu,
} from "@/shared/testing/portal-shell";

import type { PortalRole } from "../navigation";
import { AppLayout } from "./app-layout";

const config = vi.hoisted(() => ({
  noticesSource: "example" as "example" | "api",
  contractsSource: "example" as "example" | "api",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_NOTICES_SOURCE() {
        return config.noticesSource;
      },
      get VITE_CONTRACTS_SOURCE() {
        return config.contractsSource;
      },
    },
  };
});

const apiOrigin = "http://localhost:3001";
const noticesUrl = `${apiOrigin}/api/v1/notices`;
const contractsUrl = `${apiOrigin}/api/v1/contracts`;
const email = "patricia@example.test";
const contractNotices = (count: number) => ({
  asOf: "2026-12-04",
  notices: Array.from({ length: count }, (_, index) => ({
    kind: index === 0 ? "contract_notice_overdue" : "contract_notice",
    title:
      index === 0 ? "Prazo de aviso vencido" : "Prazo de aviso de contrato",
    detail: `Contrato EX-2026-0${index + 1}: aviso de exemplo ${index + 1}.`,
    referenceDate: `2026-12-0${index + 1}`,
    link: "/contratos",
  })),
});
const contracts = {
  asOf: "2026-12-04",
  contracts: [
    {
      number: "EX-2026-001",
      customer: { code: "EX-C-1", companyName: "Empresa Amostra Ltda" },
      endsOn: "2027-01-01",
      noticeDeadline: "2026-12-02",
      situation: "notice_overdue",
      hasAmendment: false,
    },
  ],
};

const destinations = {
  SELLER: [
    "Clientes",
    "Meus pedidos",
    "Triagem",
    "Documentos encaminhados",
    "Clientes em risco",
    "Clientes em atraso",
  ],
  MANAGER: [
    "Painel",
    "Métricas",
    "Pedidos",
    "Clientes",
    "Clientes em risco",
    "Triagem",
    "Documentos encaminhados",
    "Contratos",
    "Fila do financeiro",
  ],
  FINANCE: [
    "Clientes",
    "Pedidos",
    "Painel",
    "Fila do financeiro",
    "Documentos encaminhados",
  ],
  ADMIN: ["Usuários", "Carga do histórico", "Sincronização"],
} satisfies Record<PortalRole, string[]>;

function renderShell({
  role = "SELLER",
  signingOut = false,
  withClients = false,
  contractsPage = false,
}: {
  role?: PortalRole;
  signingOut?: boolean;
  withClients?: boolean;
  contractsPage?: boolean;
} = {}) {
  const onSignOut = vi.fn();
  const protectedClient = createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer menu-session" }),
  });
  const publicClient = createApiClient({ baseUrl: apiOrigin });
  const queryClient = createQueryClient();
  const router = createMemoryRouter(
    [
      {
        element: (
          <AppLayout
            user={{ id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70", email, role }}
            onSignOut={onSignOut}
            signingOut={signingOut}
            erpSyncClient={createApiClient({ baseUrl: apiOrigin })}
          />
        ),
        children: [
          {
            path: "*",
            element: contractsPage ? <ContractsPage /> : <h1>Page</h1>,
          },
        ],
      },
    ],
    { initialEntries: ["/clientes"] },
  );
  const app = <RouterProvider router={router} />;
  const view = render(
    <QueryClientProvider client={queryClient}>
      {withClients ? (
        <PortalClientsContext.Provider
          value={{ protectedClient, publicClient }}
        >
          {app}
        </PortalClientsContext.Provider>
      ) : (
        app
      )}
    </QueryClientProvider>,
  );
  return { ...view, router, onSignOut, queryClient };
}

function menuControl() {
  return screen.getByRole("button", { name: "Menu lateral" });
}

function reachable(role: "button" | "link") {
  return portalMenu()
    .queryAllByRole(role)
    .filter((element) => element !== menuControl());
}

beforeEach(() => {
  config.noticesSource = "example";
  config.contractsSource = "example";
  server.use(
    http.get(`${apiOrigin}/api/v1/erp-sync/status`, () =>
      HttpResponse.json({
        lastSucceededAt: null,
        lastAttemptAt: null,
        lastOutcome: null,
        lastFailureKind: null,
        cooldownUntil: null,
      }),
    ),
  );
});

afterEach(() => {
  config.noticesSource = "example";
  config.contractsSource = "example";
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("collapsible menu", () => {
  it("starts collapsed, with nothing inside reachable", () => {
    renderShell();

    expect(menuControl()).toHaveAttribute("aria-expanded", "false");
    expect(reachable("link")).toEqual([]);
    expect(reachable("button")).toEqual([]);
    expect(
      screen.queryByRole("navigation", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(localStorage).toHaveLength(0);
  });

  it("opens and collapses from the same control", async () => {
    renderShell();
    const content = document.getElementById(
      menuControl().getAttribute("aria-controls") ?? "",
    );
    expect(content).toHaveAttribute("hidden");

    await userEvent.click(menuControl());
    expect(menuControl()).toHaveAttribute("aria-expanded", "true");
    expect(menuControl()).toHaveFocus();
    expect(content).not.toHaveAttribute("hidden");
    expect(
      screen.getByRole("navigation", { name: "Menu principal" }),
    ).toBeVisible();

    await userEvent.keyboard("{Enter}");
    expect(menuControl()).toHaveAttribute("aria-expanded", "false");
    expect(menuControl()).toHaveFocus();
    expect(content).toHaveAttribute("hidden");
  });

  it("is remembered across pages and visits", async () => {
    const { router, unmount } = renderShell();
    await userEvent.click(menuControl());
    await router.navigate("/pedidos");
    expect(menuControl()).toHaveAttribute("aria-expanded", "true");

    unmount();
    renderShell();
    expect(menuControl()).toHaveAttribute("aria-expanded", "true");
    expect(Object.keys(localStorage)).toEqual(["distrilux.menu"]);
    expect(localStorage.getItem("distrilux.menu")).toBe("open");

    await userEvent.click(menuControl());
    expect(localStorage.getItem("distrilux.menu")).toBe("closed");
  });

  it("starts collapsed for an unknown stored state", () => {
    localStorage.setItem("distrilux.menu", "true");

    renderShell();

    expect(menuControl()).toHaveAttribute("aria-expanded", "false");
  });

  it("works when the browser blocks storage", async () => {
    const restore = blockLocalStorage();

    try {
      renderShell();
      expect(menuControl()).toHaveAttribute("aria-expanded", "false");
      await userEvent.click(menuControl());
      expect(menuControl()).toHaveAttribute("aria-expanded", "true");
    } finally {
      restore();
    }
  });
});

describe("menu content", () => {
  beforeEach(keepPortalMenuOpen);

  it.each(Object.keys(destinations) as PortalRole[])(
    "lists the destinations of %s in the prototype's order, each with an icon",
    (role) => {
      renderShell({ role });

      const links = within(
        screen.getByRole("navigation", { name: "Menu principal" }),
      ).getAllByRole("link");
      expect(links.map((link) => link.textContent)).toEqual(destinations[role]);
      for (const link of links) {
        expect(link.querySelector("svg")).toHaveAttribute(
          "aria-hidden",
          "true",
        );
      }
    },
  );

  it("announces the API-backed manager count in desktop navigation and the drawer", async () => {
    config.noticesSource = "api";
    config.contractsSource = "api";
    let calls = 0;
    server.use(
      http.get(noticesUrl, ({ request }) => {
        calls += 1;
        expect(request.headers.get("Authorization")).toBe(
          "Bearer menu-session",
        );
        return HttpResponse.json(contractNotices(2));
      }),
    );

    const { container } = renderShell({
      role: "MANAGER",
      withClients: true,
    });
    const accessibleName = "Contratos (2 contratos pedem aviso)";
    const menu = await screen.findByRole("complementary");
    expect(calls).toBe(1);
    const desktopLink = await within(menu).findByRole("link", {
      name: accessibleName,
    });
    expect(desktopLink).toHaveAccessibleName(accessibleName);
    expect(
      desktopLink.querySelector('span[aria-hidden="true"]'),
    ).toHaveTextContent("2");
    const drawer = within(container.querySelector("dialog")!);
    expect(
      drawer.getByRole("link", { name: accessibleName, hidden: true }),
    ).toBeInTheDocument();
    expect(calls).toBe(1);
  });

  it("uses singular wording for one API-backed contract notice", async () => {
    config.noticesSource = "api";
    config.contractsSource = "api";
    server.use(
      http.get(noticesUrl, () => HttpResponse.json(contractNotices(1))),
    );

    renderShell({ role: "MANAGER", withClients: true });

    expect(
      await within(await screen.findByRole("complementary")).findByRole(
        "link",
        { name: "Contratos (1 contrato pede aviso)" },
      ),
    ).toBeVisible();
  });

  it("never counts invented notices, even beside the sample contracts", async () => {
    config.noticesSource = "example";
    config.contractsSource = "example";
    let calls = 0;
    server.use(
      http.get(noticesUrl, () => {
        calls += 1;
        return HttpResponse.json(contractNotices(2));
      }),
    );

    renderShell({ role: "MANAGER", withClients: true });
    const menu = within(await screen.findByRole("complementary"));
    // Proves an absence: give a sample query time to fill the count.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(menu.getByRole("link", { name: "Contratos" })).toBeVisible();
    expect(calls).toBe(0);
  });

  it("hides the manager count when contracts and notices use different sources", async () => {
    config.noticesSource = "api";
    config.contractsSource = "example";
    let calls = 0;
    server.use(
      http.get(noticesUrl, () => {
        calls += 1;
        return HttpResponse.json(contractNotices(2));
      }),
    );

    renderShell({ role: "MANAGER", withClients: true });
    const menu = within(await screen.findByRole("complementary"));
    expect(menu.getByRole("link", { name: "Contratos" })).toBeVisible();
    expect(calls).toBe(0);
  });

  it.each(["SELLER", "FINANCE", "ADMIN"] as const)(
    "%s does not request a contract notice count",
    async (role) => {
      config.noticesSource = "api";
      config.contractsSource = "api";
      let calls = 0;
      server.use(
        http.get(noticesUrl, () => {
          calls += 1;
          return HttpResponse.json(contractNotices(1));
        }),
      );

      renderShell({ role, withClients: true });

      await screen.findByRole("navigation", { name: "Menu principal" });
      expect(calls).toBe(0);
    },
  );

  it.each([
    ["an empty API response", "api", 0],
    ["a failed API response", "api", -1],
  ] as const)("shows no count for %s", async (_label, source, count) => {
    config.noticesSource = source;
    config.contractsSource = source;
    let calls = 0;
    server.use(
      http.get(noticesUrl, () => {
        calls += 1;
        return count === -1
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json(contractNotices(count));
      }),
    );

    renderShell({ role: "MANAGER", withClients: true });
    const menu = await screen.findByRole("complementary");
    expect(within(menu).getByRole("link", { name: "Contratos" })).toBeVisible();
    expect(calls).toBe(source === "api" ? 1 : 0);
  });

  it("shares the notices request with the contracts strip and updates both on invalidation", async () => {
    config.noticesSource = "api";
    config.contractsSource = "api";
    let calls = 0;
    server.use(
      http.get(noticesUrl, () => {
        calls += 1;
        return HttpResponse.json(contractNotices(calls === 1 ? 2 : 1));
      }),
      http.get(contractsUrl, () => HttpResponse.json(contracts)),
    );

    const { queryClient } = renderShell({
      role: "MANAGER",
      withClients: true,
      contractsPage: true,
    });
    expect(
      await screen.findByRole("region", { name: "2 contratos pedem aviso" }),
    ).toBeVisible();
    const menu = within(await screen.findByRole("complementary"));
    expect(
      await menu.findByRole("link", {
        name: "Contratos (2 contratos pedem aviso)",
      }),
    ).toBeVisible();
    expect(calls).toBe(1);

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
    });

    expect(
      await screen.findByRole("region", { name: "1 contrato pede aviso" }),
    ).toBeVisible();
    expect(
      await menu.findByRole("link", {
        name: "Contratos (1 contrato pede aviso)",
      }),
    ).toBeVisible();
    expect(calls).toBe(2);
  });

  it("keeps the contracts page available and hides malformed notices", async () => {
    config.noticesSource = "api";
    config.contractsSource = "api";
    server.use(
      http.get(noticesUrl, () =>
        HttpResponse.json({
          asOf: "2026-12-04",
          notices: [
            {
              ...contractNotices(1).notices[0],
              detail: "   ",
            },
          ],
        }),
      ),
      http.get(contractsUrl, () => HttpResponse.json(contracts)),
    );

    renderShell({ role: "MANAGER", withClients: true, contractsPage: true });

    expect(await screen.findByRole("table")).toBeVisible();
    expect(
      screen.queryByRole("region", { name: /contrato.*pede aviso/ }),
    ).toBeNull();
    expect(
      within(await screen.findByRole("complementary")).getByRole("link", {
        name: "Contratos",
      }),
    ).toBeVisible();
  });

  it("removes the strip and menu count when a notices refetch fails", async () => {
    config.noticesSource = "api";
    config.contractsSource = "api";
    let calls = 0;
    server.use(
      http.get(noticesUrl, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(contractNotices(2))
          : HttpResponse.json({}, { status: 500 });
      }),
      http.get(contractsUrl, () => HttpResponse.json(contracts)),
    );

    const { queryClient } = renderShell({
      role: "MANAGER",
      withClients: true,
      contractsPage: true,
    });
    expect(
      await screen.findByRole("region", { name: "2 contratos pedem aviso" }),
    ).toBeVisible();
    const menu = within(await screen.findByRole("complementary"));
    expect(
      await menu.findByRole("link", {
        name: "Contratos (2 contratos pedem aviso)",
      }),
    ).toBeVisible();

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["contracts"] });
    });

    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "2 contratos pedem aviso" }),
      ).toBeNull(),
    );
    expect(menu.getByRole("link", { name: "Contratos" })).toBeVisible();
    expect(screen.getByRole("table")).toBeVisible();
    expect(calls).toBeGreaterThan(1);
  });

  it("hides its drawings from assistive technology", () => {
    renderShell();

    for (const drawing of screen
      .getByRole("complementary")
      .querySelectorAll("svg")) {
      expect(drawing.closest('[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it.each([
    ["SELLER", "Vendas"],
    ["MANAGER", "Gerência"],
    ["FINANCE", "Financeiro"],
    ["ADMIN", "Administração"],
  ] as const)("shows the e-mail and, for %s, %s", (role, name) => {
    renderShell({ role });

    expect(accountButton()).toHaveAccessibleName(`${email} ${name}`);
    expect(accountButton()).toHaveTextContent(/^P/);
  });

  it("keeps the e-mail and Sair out of the header", async () => {
    renderShell();
    await openAccount();

    const header = within(screen.getByRole("banner"));
    // The header also holds the closed drawer, which is out of reach.
    expect(
      header
        .queryAllByText(email)
        .filter((element) => element.closest("dialog:not([open])") === null),
    ).toEqual([]);
    expect(header.queryByRole("button", { name: "Sair" })).toBeNull();
  });

  it("reveals Sair as the next stop and hides it again", async () => {
    const { onSignOut } = renderShell();
    const account = accountButton();
    expect(account).toHaveAttribute("aria-expanded", "false");
    expect(portalMenu().queryByRole("button", { name: "Sair" })).toBeNull();

    account.focus();
    await userEvent.keyboard("{Enter}");
    expect(account).toHaveAttribute("aria-expanded", "true");
    await userEvent.tab();
    const signOut = portalMenu().getByRole("button", { name: "Sair" });
    expect(signOut).toHaveFocus();
    expect(account.getAttribute("aria-controls")).toBe(
      signOut.closest("[id]")?.id,
    );

    await userEvent.click(account);
    expect(account).toHaveAttribute("aria-expanded", "false");
    expect(portalMenu().queryByRole("button", { name: "Sair" })).toBeNull();
    expect(onSignOut).not.toHaveBeenCalled();
  });

  it("signs out from the account", async () => {
    const { onSignOut } = renderShell();

    await userEvent.click(await openAccount());

    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("ignores further activation while signing out", async () => {
    const { onSignOut } = renderShell({ signingOut: true });

    await userEvent.click(accountButton());
    const signOut = portalMenu().getByRole("button", { name: "Saindo…" });
    expect(signOut).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(signOut);
    expect(onSignOut).not.toHaveBeenCalled();
  });
});

describe("theme choice", () => {
  beforeEach(keepPortalMenuOpen);

  function choices() {
    const group = within(portalMenu().getByRole("group", { name: "Tema" }));
    return ["Tema do sistema", "Tema claro", "Tema escuro"].map((name) =>
      group.getByRole("button", { name }),
    );
  }

  function pressed() {
    return choices().map((choice) => choice.getAttribute("aria-pressed"));
  }

  it("starts on the system's theme", () => {
    renderShell();

    expect(pressed()).toEqual(["true", "false", "false"]);
  });

  it("applies and reports each choice", async () => {
    renderShell();
    const [system, light, dark] = choices();

    await userEvent.click(dark);
    expect(pressed()).toEqual(["false", "false", "true"]);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    await userEvent.click(light);
    expect(pressed()).toEqual(["false", "true", "false"]);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(Object.keys(localStorage).sort()).toEqual([
      "distrilux.menu",
      "distrilux.theme",
    ]);

    await userEvent.click(system);
    expect(pressed()).toEqual(["true", "false", "false"]);
    expect(document.documentElement).not.toHaveAttribute("data-theme");
  });
});

describe("drawer", () => {
  // jsdom does not open dialogs as modal, so its content is read while closed.
  it("holds the same destinations, theme choice and account", () => {
    const { container } = renderShell({ role: "MANAGER" });
    const drawer = within(container.querySelector("dialog")!);
    const options = { hidden: true };

    expect(
      drawer.getAllByRole("link", options).map((link) => link.textContent),
    ).toEqual(destinations.MANAGER);
    expect(
      drawer.getByRole("group", { ...options, name: "Tema" }),
    ).toBeInTheDocument();
    expect(
      drawer.getByRole("button", { ...options, name: `${email} Gerência` }),
    ).toBeInTheDocument();
  });
});
