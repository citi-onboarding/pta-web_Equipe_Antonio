import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { JsonBodyType } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { usersFixture } from "@/features/users/__tests__/users-fixtures";
import { readSessionToken } from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import {
  apiOrigin,
  main,
  recordRequests,
  renderPortal,
} from "../testing/portal-harness";

const mode = vi.hoisted(() => ({ source: "api" as "api" | "example" }));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_USERS_SOURCE() {
        return mode.source;
      },
    },
  };
});

const usersUrl = `${apiOrigin}/api/v1/users`;
const notice = "Contas inventadas · a lista real ainda não está ligada.";
const failure = "Não foi possível carregar os usuários.";

beforeEach(keepPortalMenuOpen);
afterEach(() => {
  mode.source = "api";
  localStorage.clear();
  sessionStorage.clear();
});

function serve(body: JsonBodyType = { users: usersFixture }) {
  const authorization: (string | null)[] = [];
  server.use(
    http.get(usersUrl, ({ request }) => {
      authorization.push(request.headers.get("Authorization"));
      return HttpResponse.json(body);
    }),
  );
  return authorization;
}

const findTable = () =>
  main().findByRole("table", { name: "Usuários do portal" });
const queryTable = () =>
  main().queryByRole("table", { name: "Usuários do portal" });

/** A row's cells, without the titles shown only on narrow screens. */
const cellValues = (row: HTMLElement) =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => {
      const copy = cell.cloneNode(true) as HTMLElement;
      copy
        .querySelectorAll("[data-mobile-label]")
        .forEach((label) => label.remove());
      return copy.textContent;
    });

describe("users page", () => {
  it("lists every account in the order received, with the role in Portuguese", async () => {
    const authorization = serve();
    renderPortal("ADMIN", "/usuarios");

    const table = await findTable();
    const [header, ...rows] = within(table).getAllByRole("row");

    expect(
      within(header!)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["E-mail", "Perfil", "Código de vendedor"]);
    expect(rows.map((row) => cellValues(row).slice(0, 2))).toEqual([
      ["vendas@example.test", "Vendedor"],
      ["gerencia@example.test", "Gerente"],
      ["titulos@example.test", "Financeiro"],
      ["acessos@example.test", "Administrador"],
    ]);
    expect(cellValues(rows[0]!)[2]).toBe("Vendedora Teste");
    expect(authorization).toEqual(["Bearer token"]);
    expect(main().queryByText(notice)).not.toBeInTheDocument();
  });

  it("says that an account has no seller code", async () => {
    serve();
    renderPortal("ADMIN", "/usuarios");

    const rows = within(await findTable())
      .getAllByRole("row")
      .slice(2);

    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(
        within(row).getByText("Sem código de vendedor"),
      ).toBeInTheDocument();
      expect(within(row).getByText("—")).toHaveAttribute("aria-hidden", "true");
      expect(row).not.toHaveTextContent("null");
    }
  });

  it("says that there is no account, without a table", async () => {
    serve({ users: [] });
    renderPortal("ADMIN", "/usuarios");

    expect(
      await main().findByText("Nenhum usuário cadastrado."),
    ).toBeInTheDocument();
    expect(queryTable()).not.toBeInTheDocument();
  });

  it.each([
    ["an unknown role", { users: [{ ...usersFixture[0], role: "OWNER" }] }],
    ["no list of accounts", { items: usersFixture }],
  ])("shows the error state for a response with %s", async (_name, body) => {
    serve(body);
    renderPortal("ADMIN", "/usuarios");

    expect(await main().findByRole("alert")).toHaveTextContent(failure);
    expect(queryTable()).not.toBeInTheDocument();
    expect(main().queryByText(/@example\.test/)).not.toBeInTheDocument();
  });

  it("shows an error instead of the empty state for HTTP 429", async () => {
    server.use(
      http.get(usersUrl, () => HttpResponse.json({}, { status: 429 })),
    );
    renderPortal("ADMIN", "/usuarios");

    expect(await main().findByRole("alert")).toHaveTextContent(failure);
    expect(main().queryByText("Nenhum usuário cadastrado.")).toBeNull();
    expect(queryTable()).not.toBeInTheDocument();
  });

  it.each([
    ["answers 500", () => HttpResponse.json({}, { status: 500 })],
    ["cannot be reached", () => HttpResponse.error()],
  ])(
    "offers a retry by keyboard when the API %s",
    async (_name, failingAnswer) => {
      let recovered = false;
      server.use(
        http.get(usersUrl, () =>
          recovered
            ? HttpResponse.json({ users: usersFixture })
            : failingAnswer(),
        ),
      );
      const user = userEvent.setup();
      renderPortal("ADMIN", "/usuarios");

      const alert = await main().findByRole("alert");
      expect(alert).toHaveTextContent(failure);
      expect(queryTable()).not.toBeInTheDocument();
      expect(main().queryByText(/@example\.test/)).not.toBeInTheDocument();

      recovered = true;
      const retry = within(alert).getByRole("button", {
        name: "Tentar novamente",
      });
      for (let stops = 0; stops < 30; stops += 1) {
        if (retry === document.activeElement) break;
        await user.tab();
      }
      expect(retry).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(await findTable()).toBeInTheDocument();
    },
  );

  it("announces loading before there is anything to show", async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(usersUrl, async () => {
        await held;
        return HttpResponse.json({ users: usersFixture });
      }),
    );
    renderPortal("ADMIN", "/usuarios");

    expect(main().getByRole("status")).toHaveTextContent("Carregando…");
    expect(queryTable()).not.toBeInTheDocument();
    expect(
      main().queryByText("Nenhum usuário cadastrado."),
    ).not.toBeInTheDocument();

    release();
    expect(await findTable()).toBeInTheDocument();
  });

  it.each(["SELLER", "MANAGER", "FINANCE"] as const)(
    "shows the no-access page to %s and requests no list",
    async (role) => {
      const recorded = recordRequests(["/api/v1/users"]);
      renderPortal(role, "/usuarios");

      expect(
        await screen.findByRole("heading", {
          level: 1,
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      expect(recorded.requests).toEqual([]);
      recorded.stop();
    },
  );

  it("ends an expired session", async () => {
    server.use(
      http.get(usersUrl, () => HttpResponse.json({}, { status: 401 })),
    );
    const { router } = renderPortal("ADMIN", "/usuarios");

    await waitFor(() => expect(router.state.location.pathname).toBe("/entrar"));
    expect(readSessionToken()).toBeNull();
  });

  it("keeps the session when the role changed on the server", async () => {
    server.use(
      http.get(usersUrl, () => HttpResponse.json({}, { status: 403 })),
    );
    renderPortal("ADMIN", "/usuarios");

    const alert = await main().findByRole("alert");
    expect(alert).toHaveTextContent(failure);
    expect(
      within(alert).getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
    expect(queryTable()).not.toBeInTheDocument();
    expect(main().queryByText(/@example\.test/)).not.toBeInTheDocument();
    expect(readSessionToken()).toBe("token");
  });

  it("shows labelled sample accounts in an example build, sending no request", async () => {
    mode.source = "example";
    const recorded = recordRequests(["/api/v1/users"]);
    renderPortal("ADMIN", "/usuarios");

    const table = await findTable();

    expect(main().getByText(notice)).toBeInTheDocument();
    for (const role of ["Vendedor", "Gerente", "Financeiro", "Administrador"]) {
      expect(within(table).getByText(role)).toBeInTheDocument();
    }
    expect(within(table).getByText("Vendedor Exemplo")).toBeInTheDocument();
    expect(recorded.requests).toEqual([]);
    recorded.stop();
  });

  it("drops the accounts when the administrator signs out", async () => {
    serve();
    server.use(
      http.post(
        `${apiOrigin}/api/v1/auth/logout`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const { router, queryClient } = renderPortal("ADMIN", "/usuarios");
    await findTable();
    expect(queryClient.getQueriesData({ queryKey: ["users"] })).toHaveLength(1);

    await userEvent.click(await openAccount());

    await waitFor(() => expect(router.state.location.pathname).toBe("/entrar"));
    expect(queryClient.getQueriesData({ queryKey: ["users"] })).toEqual([]);
  });
});
