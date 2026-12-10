import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

const apiOrigin = "http://localhost:3001";
const email = "patricia@example.test";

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
}: { role?: PortalRole; signingOut?: boolean } = {}) {
  const onSignOut = vi.fn();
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
        children: [{ path: "*", element: <h1>Page</h1> }],
      },
    ],
    { initialEntries: ["/clientes"] },
  );
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, onSignOut };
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
