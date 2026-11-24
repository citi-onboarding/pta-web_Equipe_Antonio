import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { createPortalRoutes } from "./router";

const cases = [
  {
    role: "SELLER",
    name: "Patrícia",
    landing: "/clientes",
    title: "Clientes",
    menu: [
      ["Clientes", "/clientes"],
      ["Meus pedidos", "/pedidos"],
      ["Triagem", "/triagem"],
    ],
  },
  {
    role: "MANAGER",
    name: "Fernanda",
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
    name: "Financeiro",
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
    name: "Admin",
    landing: "/usuarios",
    title: "Usuários",
    menu: [
      ["Usuários", "/usuarios"],
      ["Carga do histórico", "/carga-do-historico"],
      ["Sincronização", "/sincronizacao"],
    ],
  },
] as const;

type TestUser = Pick<(typeof cases)[number], "name" | "role">;

function renderPortal(user: TestUser, path = "/") {
  const router = createMemoryRouter(createPortalRoutes(user), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("application router", () => {
  it.each(cases)("opens the landing page and menu for $role", async (user) => {
    const router = renderPortal(user);

    expect(
      await screen.findByRole("heading", { level: 1, name: user.title }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(user.landing);

    const header = screen.getByRole("banner");
    expect(within(header).getByText(user.name)).toBeInTheDocument();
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
      expect(content.textContent).toBe(heading.textContent);
      expect(router.state.location.pathname).toBe(path);
    });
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
});
