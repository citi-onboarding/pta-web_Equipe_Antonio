import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { customerRecordFixture } from "@/features/customer-lookup/__tests__/customer-fixtures";

import {
  readSessionToken,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { blockSessionStorage } from "@/shared/testing/blocked-session-storage";
import { server } from "@/shared/testing/msw/server";
import {
  keepPortalMenuOpen,
  openAccount,
  portalMenu,
} from "@/shared/testing/portal-shell";

import { menuForRole, navigation, navigationLabel } from "./navigation";
import { AppProviders } from "./providers";
import { router } from "./router";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

const sourceMode = vi.hoisted(() => ({
  customerLookup: "example" as "example" | "api",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_CUSTOMER_LOOKUP_SOURCE() {
        return sourceMode.customerLookup;
      },
      VITE_ORDERS_SOURCE: "example",
    },
  };
});

const currentUserUrl = "http://localhost:3001/api/v1/auth/me";
const customerSearchUrl = "http://localhost:3001/api/v1/customers";
const customerRecentUrl = `${customerSearchUrl}/recent`;
const erpStatusUrl = "http://localhost:3001/api/v1/erp-sync/status";
const manager = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};
const internalPaths: string[] = [
  "/",
  ...Object.values(navigation).map((entry) => entry.path),
];
/** The dashboard's level-1 heading greets by the hour in Recife. */
const GREETING = /^(Bom dia|Boa tarde|Boa noite)$/;
const roleCases = [
  { role: "SELLER", landing: "/clientes", title: "Clientes" },
  { role: "MANAGER", landing: "/painel", title: GREETING },
  { role: "FINANCE", landing: "/painel", title: GREETING },
  { role: "ADMIN", landing: "/usuarios", title: "Usuários" },
] as const;

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function observeQueryClientClears(onCleared?: (client: QueryClient) => void) {
  const cacheSnapshots: (readonly unknown[])[][] = [];
  const clear = QueryClient.prototype.clear;
  vi.spyOn(QueryClient.prototype, "clear").mockImplementation(function (
    this: QueryClient,
  ) {
    clear.call(this);
    onCleared?.(this);
    cacheSnapshots.push(
      this.getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    );
  });
  return cacheSnapshots;
}

beforeEach(async () => {
  sessionStorage.clear();
  sourceMode.customerLookup = "example";
  server.use(
    http.get(customerRecentUrl, () => HttpResponse.json({ customers: [] })),
  );
  await router.navigate("/");
});
afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("AppProviders", () => {
  it("starts a visitor at the public sign-in page", async () => {
    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sair" }),
    ).not.toBeInTheDocument();
  });

  it("does not show the development preview profile selector", async () => {
    render(<AppProviders />);

    expect(
      screen.queryByRole("combobox", { name: "Perfil da prévia" }),
    ).not.toBeInTheDocument();
  });

  it("covers the portal root and every internal destination", () => {
    // The root, the ten destinations of the role matrix (PRD tables 4.2 and
    // 10.1), the seller's overdue customers (S1-17), the forwarded documents
    // (S3-18) and the manager's monitoring metrics (S3-19).
    expect(internalPaths).toHaveLength(14);
  });

  it.each(internalPaths)(
    "redirects a visitor from %s without requesting the current user",
    async (path) => {
      let currentUserRequests = 0;
      server.use(
        http.get(currentUserUrl, () => {
          currentUserRequests += 1;
          return HttpResponse.json({}, { status: 401 });
        }),
      );
      await router.navigate(path);

      render(<AppProviders />);

      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/entrar"),
      );
      expect(
        screen.getByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      expect(currentUserRequests).toBe(0);
    },
  );

  it("confirms a stored token and shows the real manager identity", async () => {
    const authorization: (string | null)[] = [];
    server.use(
      http.get(currentUserUrl, ({ request }) => {
        authorization.push(request.headers.get("authorization"));
        return HttpResponse.json(manager);
      }),
    );
    writeSessionToken("token-manager");
    await router.navigate("/painel");

    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: GREETING }),
    ).toBeInTheDocument();
    expect(authorization).toEqual(["Bearer token-manager"]);
    expect(
      within(await screen.findByRole("complementary")).getByText(manager.email),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/painel");
  });

  it("discards a rejected stored token and opens sign-in", async () => {
    let currentUserRequests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        currentUserRequests += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    writeSessionToken("rejected-token");
    await router.navigate("/painel");

    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(currentUserRequests).toBe(1);
    expect(readSessionToken()).toBeNull();
    expect(router.state.location.pathname).toBe("/entrar");
  });

  it.each(["429", "503", "network", "contract"] as const)(
    "keeps the token and offers retry after a %s session failure",
    async (failure) => {
      const authorization: (string | null)[] = [];
      server.use(
        http.get(currentUserUrl, ({ request }) => {
          authorization.push(request.headers.get("authorization"));
          if (failure === "network") {
            return HttpResponse.error();
          }
          if (failure === "contract") {
            return HttpResponse.json({ ...manager, role: "UNKNOWN" });
          }
          return HttpResponse.json(
            { detail: "private session detail" },
            { status: Number(failure) },
          );
        }),
      );
      writeSessionToken("token-manager");
      await router.navigate("/painel");

      render(<AppProviders />);

      await waitFor(() => expect(authorization).toHaveLength(2), {
        timeout: 3_000,
      });
      expect(authorization).toEqual([
        "Bearer token-manager",
        "Bearer token-manager",
      ]);
      expect(readSessionToken()).toBe("token-manager");
      expect(router.state.location.pathname).toBe("/painel");
      expect(
        await screen.findByText("Não foi possível conectar ao portal agora."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Tentar de novo" }),
      ).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent("private session detail");
    },
  );

  it("opens the requested page after retrying an unavailable session", async () => {
    let requests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        requests += 1;
        return requests <= 2
          ? HttpResponse.json({}, { status: 503 })
          : HttpResponse.json(manager);
      }),
    );
    writeSessionToken("token-manager");
    await router.navigate("/painel");

    render(<AppProviders />);

    const retry = await screen.findByRole(
      "button",
      { name: "Tentar de novo" },
      { timeout: 3_000 },
    );
    await userEvent.click(retry);
    expect(
      await screen.findByRole("heading", { name: GREETING }),
    ).toBeInTheDocument();
    expect(requests).toBe(3);
    expect(readSessionToken()).toBe("token-manager");
    expect(router.state.location.pathname).toBe("/painel");
  });

  it("shows the loading state while Tentar de novo checks the session again", async () => {
    const retryResponse = holdResponse();
    let requests = 0;
    server.use(
      http.get(currentUserUrl, async () => {
        requests += 1;
        if (requests <= 2) {
          return HttpResponse.json({}, { status: 503 });
        }
        await retryResponse.pending;
        return HttpResponse.json(manager);
      }),
    );
    writeSessionToken("token-manager");
    await router.navigate("/painel");
    render(<AppProviders />);

    await userEvent.click(
      await screen.findByRole(
        "button",
        { name: "Tentar de novo" },
        { timeout: 3_000 },
      ),
    );

    try {
      expect(await screen.findByRole("status")).toHaveTextContent(
        "Carregando…",
      );
      expect(
        screen.queryByRole("button", { name: "Tentar de novo" }),
      ).not.toBeInTheDocument();
    } finally {
      retryResponse.release();
    }
    expect(
      await screen.findByRole("heading", { name: GREETING }),
    ).toBeInTheDocument();
  });

  it("redirects a confirmed user who opens sign-in", async () => {
    const authorization: (string | null)[] = [];
    server.use(
      http.get(currentUserUrl, ({ request }) => {
        authorization.push(request.headers.get("authorization"));
        return HttpResponse.json(manager);
      }),
    );
    writeSessionToken("token-manager");
    await router.navigate("/entrar");

    render(<AppProviders />);

    await waitFor(() => expect(router.state.location.pathname).toBe("/painel"));
    expect(authorization).toEqual(["Bearer token-manager"]);
    expect(
      screen.queryByRole("heading", { name: "Entrar" }),
    ).not.toBeInTheDocument();
    expect(
      within(await screen.findByRole("complementary")).getByText(manager.email),
    ).toBeInTheDocument();
  });

  it("clears a rejected token on sign-in and shows the form", async () => {
    let requests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        requests += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    writeSessionToken("rejected-token");
    await router.navigate("/entrar");

    render(<AppProviders />);

    await waitFor(() => expect(readSessionToken()).toBeNull());
    expect(requests).toBe(1);
    // The token is cleared before the form replaces the loading state, so a
    // busy machine can still show "Carregando…" here: wait for the form.
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/entrar");
  });

  it.each([
    ["search", "/clientes"],
    ["record", "/clientes/EX-C-9001"],
  ] as const)(
    "ends the session after a protected customer %s request returns 401",
    async (requestKind, path) => {
      sourceMode.customerLookup = "api";
      const requests: { url: string; authorization: string | null }[] = [];
      server.use(
        http.get(currentUserUrl, () => HttpResponse.json(manager)),
        http.get(customerSearchUrl, ({ request }) => {
          requests.push({
            url: request.url,
            authorization: request.headers.get("authorization"),
          });
          return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
        }),
        http.get(customerRecentUrl, () => HttpResponse.json({ customers: [] })),
        http.get(`${customerSearchUrl}/:code`, ({ request }) => {
          requests.push({
            url: request.url,
            authorization: request.headers.get("authorization"),
          });
          return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
        }),
      );
      const clearedClients: QueryClient[] = [];
      const cacheSnapshots = observeQueryClientClears((client) =>
        clearedClients.push(client),
      );
      const redirects: string[] = [];
      const unsubscribe = router.subscribe(({ location }) => {
        if (location.pathname === "/entrar") redirects.push(location.pathname);
      });
      writeSessionToken("protected-token");
      await router.navigate(path);
      render(<AppProviders />);

      try {
        if (requestKind === "search") {
          await screen.findByRole("heading", { name: "Clientes" });
          await userEvent.type(
            screen.getByPlaceholderText(
              "Buscar por nome, código ou CNPJ (com ou sem pontuação)",
            ),
            "pitanga",
          );
        }
        expect(
          await screen.findByRole("heading", { name: "Entrar" }),
        ).toBeInTheDocument();
        expect(readSessionToken()).toBeNull();
        expect(router.state.location.pathname).toBe("/entrar");
        expect(requests).toHaveLength(1);
        expect(requests[0].authorization).toBe("Bearer protected-token");
        expect(cacheSnapshots).toEqual([[]]);
        expect(redirects).toEqual(["/entrar"]);
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(requests).toHaveLength(1);
        for (const client of clearedClients) {
          expect(client.getQueryCache().getAll()).toEqual([]);
        }
      } finally {
        unsubscribe();
      }
    },
  );

  it("ends the session when a refined search returns 401 over earlier results", async () => {
    sourceMode.customerLookup = "api";
    const mountedClients: QueryClient[] = [];
    const mount = QueryClient.prototype.mount;
    vi.spyOn(QueryClient.prototype, "mount").mockImplementation(function (
      this: QueryClient,
    ) {
      mountedClients.push(this);
      return mount.call(this);
    });
    const terms: string[] = [];
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(customerSearchUrl, ({ request }) => {
        const term = new URL(request.url).searchParams.get("search") ?? "";
        terms.push(term);
        return term === "pitanga"
          ? HttpResponse.json({
              customers: [
                {
                  code: "EX-C-9001",
                  companyName: "Empresa mantida durante a busca",
                  cnpj: "12345678000190",
                  city: "Recife",
                  state: "PE",
                  seller: "Marina Teixeira",
                  status: "ATIVO",
                  hasOverdue: false,
                },
              ],
            })
          : HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
    );
    writeSessionToken("refined-search-token");
    await router.navigate("/clientes");
    render(<AppProviders />);
    const user = userEvent.setup();

    const search = await screen.findByRole("searchbox");
    await user.type(search, "pitanga");
    await screen.findByRole("link", { name: /Empresa mantida/ });
    await user.type(search, "s");

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Empresa mantida durante a busca"),
    ).not.toBeInTheDocument();
    expect(readSessionToken()).toBeNull();
    expect(router.state.historyAction).toBe("REPLACE");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(terms).toEqual(["pitanga", "pitangas"]);
    expect(mountedClients).toHaveLength(1);
    expect(mountedClients[0].getQueryCache().getAll()).toEqual([]);
  });

  it("removes previously loaded customer results when a search refresh returns 401", async () => {
    sourceMode.customerLookup = "api";
    const mountedClients: QueryClient[] = [];
    const mount = QueryClient.prototype.mount;
    vi.spyOn(QueryClient.prototype, "mount").mockImplementation(function (
      this: QueryClient,
    ) {
      mountedClients.push(this);
      return mount.call(this);
    });
    const requests: string[] = [];
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(customerSearchUrl, ({ request }) => {
        requests.push(request.url);
        return requests.length === 1
          ? HttpResponse.json({
              customers: [
                {
                  code: "EX-C-9001",
                  companyName: "Empresa carregada antes do 401",
                  cnpj: "12345678000190",
                  city: "Recife",
                  state: "PE",
                  seller: "Marina Teixeira",
                  status: "ATIVO",
                  hasOverdue: false,
                },
              ],
            })
          : HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
      http.get(customerRecentUrl, () => HttpResponse.json({ customers: [] })),
      http.get(`${customerSearchUrl}/:code`, () =>
        HttpResponse.json(customerRecordFixture()),
      ),
    );
    const clears = observeQueryClientClears();
    const landings: string[] = [];
    const unsubscribe = router.subscribe(({ location, historyAction }) => {
      if (location.pathname === "/entrar")
        landings.push(`${location.pathname}:${historyAction}`);
    });
    writeSessionToken("loaded-search-token");
    await router.navigate("/clientes");
    render(<AppProviders />);
    const user = userEvent.setup();

    try {
      const search = await screen.findByRole("searchbox");
      await user.type(search, "pitanga");
      expect(
        await screen.findByRole("link", {
          name: /Empresa carregada antes do 401/,
        }),
      ).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(mountedClients).toHaveLength(1);
      const client = mountedClients[0];

      await client.invalidateQueries({ queryKey: ["customer-lookup"] });
      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeVisible();
      expect(
        screen.queryByText("Empresa carregada antes do 401"),
      ).not.toBeInTheDocument();
      expect(readSessionToken()).toBeNull();
      expect(router.state.historyAction).toBe("REPLACE");
      expect(landings).toEqual(["/entrar:REPLACE"]);
      expect(clears).toEqual([[]]);
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(requests).toHaveLength(2);
      expect(client.getQueryCache().getAll()).toEqual([]);
    } finally {
      unsubscribe();
    }
  });

  it("isolates customer data and credentials when another user signs in", async () => {
    sourceMode.customerLookup = "api";
    const pendingB = holdResponse();
    const authorizations: (string | null)[] = [];
    const userB = {
      ...manager,
      id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f71",
      email: "seller-b@example.test",
      role: "SELLER",
    };
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(`${customerSearchUrl}/EX-C-9001`, async ({ request }) => {
        const authorization = request.headers.get("authorization");
        authorizations.push(authorization);
        if (authorization === "Bearer token-b") {
          await pendingB.pending;
          return HttpResponse.json({
            ...customerRecordFixture(),
            companyName: "Empresa exemplo B",
            availableCents: 123,
          });
        }
        return HttpResponse.json(customerRecordFixture());
      }),
      http.post(
        "http://localhost:3001/api/v1/auth/logout",
        () => new HttpResponse(null, { status: 204 }),
      ),
      http.post("http://localhost:3001/api/v1/auth/login", () =>
        HttpResponse.json({ token: "token-b", user: userB }),
      ),
    );
    writeSessionToken("token-a");
    await router.navigate("/clientes/EX-C-9001");
    render(<AppProviders />);
    const user = userEvent.setup();
    const leakedStates: string[] = [];
    const observer = new MutationObserver(() => {
      const text = document.body.textContent ?? "";
      if (text.includes("Obras Pitanga Ltda") || text.includes("26.000,00")) {
        leakedStates.push(text);
      }
    });

    try {
      expect(
        await screen.findByRole("heading", { name: "Obras Pitanga Ltda" }),
      ).toBeVisible();
      await user.click(await openAccount());
      await screen.findByRole("heading", { name: "Entrar" });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        characterData: true,
      });
      expect(document.body).not.toHaveTextContent("Obras Pitanga Ltda");
      expect(document.body).not.toHaveTextContent("R$ 26.000,00");
      await user.type(
        screen.getByRole("textbox", { name: "E-mail" }),
        userB.email,
      );
      await user.type(screen.getByLabelText("Senha"), "example-password");
      await user.click(screen.getByRole("button", { name: "Entrar" }));
      await screen.findByRole("heading", { name: "Clientes" });
      expect(screen.getByRole("searchbox")).toHaveValue("");
      await router.navigate("/clientes/EX-C-9001");
      await waitFor(() => expect(authorizations).toHaveLength(2));
      expect(document.body).not.toHaveTextContent("Obras Pitanga Ltda");
      expect(document.body).not.toHaveTextContent("R$ 26.000,00");
      expect(authorizations).toEqual(["Bearer token-a", "Bearer token-b"]);
      pendingB.release();
      expect(
        await screen.findByRole("heading", { name: "Empresa exemplo B" }),
      ).toBeVisible();
      expect(document.body).not.toHaveTextContent("Obras Pitanga Ltda");
      expect(readSessionToken()).toBe("token-b");
      expect(leakedStates).toEqual([]);
    } finally {
      observer.disconnect();
      pendingB.release();
    }
  });

  it("removes a previously loaded customer when its refresh returns 401", async () => {
    sourceMode.customerLookup = "api";
    const mountedClients: QueryClient[] = [];
    const mount = QueryClient.prototype.mount;
    vi.spyOn(QueryClient.prototype, "mount").mockImplementation(function (
      this: QueryClient,
    ) {
      mountedClients.push(this);
      return mount.call(this);
    });
    let requests = 0;
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(`${customerSearchUrl}/EX-C-9001`, () => {
        requests += 1;
        return requests === 1
          ? HttpResponse.json(customerRecordFixture())
          : HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
    );
    writeSessionToken("refresh-token");
    await router.navigate("/clientes/EX-C-9001");
    render(<AppProviders />);
    await screen.findByRole("heading", { name: "Obras Pitanga Ltda" });
    expect(mountedClients).toHaveLength(1);
    const client = mountedClients[0];
    await client.invalidateQueries({ queryKey: ["customer-lookup"] });
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeVisible();
    expect(document.body).not.toHaveTextContent("Obras Pitanga Ltda");
    expect(document.body).not.toHaveTextContent("26.000,00");
    expect(readSessionToken()).toBeNull();
    expect(router.state.historyAction).toBe("REPLACE");
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(client.getQueryCache().getAll()).toEqual([]);
    expect(requests).toBe(2);
  });

  it("handles overlapping customer and ERP rejection with one replacement landing", async () => {
    sourceMode.customerLookup = "api";
    const response = holdResponse();
    const started: string[] = [];
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(`${customerSearchUrl}/EX-C-9001`, async () => {
        started.push("customer");
        await response.pending;
        return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
      http.get(erpStatusUrl, async () => {
        started.push("erp");
        await response.pending;
        return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
    );
    const clients: QueryClient[] = [];
    const clears = observeQueryClientClears((client) => clients.push(client));
    const landings: string[] = [];
    const unsubscribe = router.subscribe(({ location }) => {
      if (location.pathname === "/entrar") landings.push(location.pathname);
    });
    writeSessionToken("overlapping-token");
    await router.navigate("/clientes/EX-C-9001");
    render(<AppProviders />);
    try {
      await waitFor(() => expect(started).toHaveLength(2));
      response.release();
      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeVisible();
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(readSessionToken()).toBeNull();
      expect(router.state.historyAction).toBe("REPLACE");
      expect(landings).toEqual(["/entrar"]);
      expect(clears).toEqual([[]]);
      expect(started).toHaveLength(2);
      for (const client of clients)
        expect(client.getQueryCache().getAll()).toEqual([]);
    } finally {
      response.release();
      unsubscribe();
    }
  });

  it("does not treat a public login 401 as a rejected session", async () => {
    let loginRequests = 0;
    let currentUserRequests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        currentUserRequests += 1;
        return HttpResponse.json(manager);
      }),
      http.post("http://localhost:3001/api/v1/auth/login", () => {
        loginRequests += 1;
        return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
    );
    await router.navigate("/entrar");
    render(<AppProviders />);
    const user = userEvent.setup();

    await user.type(
      await screen.findByRole("textbox", { name: "E-mail" }),
      "seller@example.test",
    );
    await user.type(screen.getByLabelText("Senha"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "E-mail ou senha incorretos",
    );
    expect(router.state.location.pathname).toBe("/entrar");
    expect(readSessionToken()).toBeNull();
    expect(loginRequests).toBe(1);
    expect(currentUserRequests).toBe(0);
  });

  it("ends the session when the protected ERP status request returns 401", async () => {
    let statusRequests = 0;
    const cacheSnapshots = observeQueryClientClears();
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.get(erpStatusUrl, () => {
        statusRequests += 1;
        return HttpResponse.json({ title: "Unauthorized" }, { status: 401 });
      }),
    );
    writeSessionToken("protected-token");
    await router.navigate("/painel");
    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(readSessionToken()).toBeNull();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(statusRequests).toBe(1);
    expect(cacheSnapshots).toEqual([[]]);
  });

  it("announces the user after logout returns 401 and the protected cache clears", async () => {
    const announcements: unknown[] = [];
    const channel = new BroadcastChannel("distrilux-session");
    channel.onmessage = (event: MessageEvent) => announcements.push(event.data);
    const cacheSnapshots = observeQueryClientClears();
    server.use(
      http.get(currentUserUrl, () => HttpResponse.json(manager)),
      http.post("http://localhost:3001/api/v1/auth/logout", () =>
        HttpResponse.json({ title: "Unauthorized" }, { status: 401 }),
      ),
    );
    writeSessionToken("protected-token");
    await router.navigate("/painel");
    render(<AppProviders />);

    try {
      await screen.findByRole("heading", { name: GREETING });
      await userEvent.click(await openAccount());
      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      await waitFor(() => expect(announcements).toHaveLength(1));
      expect(announcements).toEqual([
        { type: "signed-out", userId: manager.id },
      ]);
      expect(cacheSnapshots.length).toBeGreaterThan(0);
      expect(cacheSnapshots.every((snapshot) => snapshot.length === 0)).toBe(
        true,
      );
      expect(readSessionToken()).toBeNull();
      expect(router.state.location.pathname).toBe("/entrar");
    } finally {
      channel.close();
    }
  });

  it.each(["429", "503", "network", "contract"] as const)(
    "keeps an unconfirmed token after %s while offering the sign-in form",
    async (failure) => {
      let requests = 0;
      server.use(
        http.get(currentUserUrl, () => {
          requests += 1;
          if (failure === "network") {
            return HttpResponse.error();
          }
          if (failure === "contract") {
            return HttpResponse.json({ ...manager, role: "UNKNOWN" });
          }
          return HttpResponse.json({}, { status: Number(failure) });
        }),
      );
      writeSessionToken("stale-token");
      await router.navigate("/entrar");

      render(<AppProviders />);

      await waitFor(() => expect(requests).toBe(2), { timeout: 3_000 });
      expect(readSessionToken()).toBe("stale-token");
      expect(
        screen.getByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Tentar de novo" }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["/painel", "/entrar"])(
    "announces session confirmation before showing %s",
    async (path) => {
      const response = holdResponse();
      let requests = 0;
      server.use(
        http.get(currentUserUrl, async () => {
          requests += 1;
          await response.pending;
          return HttpResponse.json(manager);
        }),
      );
      writeSessionToken("token-manager");
      await router.navigate(path);

      render(<AppProviders />);

      try {
        await waitFor(() => expect(requests).toBe(1));
        expect(screen.getByRole("status")).toHaveTextContent("Carregando…");
        expect(
          screen.queryByRole("navigation", { name: "Menu principal" }),
        ).not.toBeInTheDocument();
        expect(
          screen.queryByRole("heading", { name: "Entrar" }),
        ).not.toBeInTheDocument();
      } finally {
        response.release();
      }
      expect(
        await screen.findByRole("heading", { name: GREETING }),
      ).toBeInTheDocument();
    },
  );

  it.each(roleCases)(
    "uses the confirmed $role role for landing, menu and identity",
    async ({ role, landing, title }) => {
      const authorization: (string | null)[] = [];
      const confirmedUser = {
        ...manager,
        email: role.toLowerCase() + "@example.test",
        role,
      };
      server.use(
        http.get(currentUserUrl, ({ request }) => {
          authorization.push(request.headers.get("authorization"));
          return HttpResponse.json(confirmedUser);
        }),
      );
      writeSessionToken("token-for-role");

      render(<AppProviders />);

      expect(
        await screen.findByRole("heading", { name: title, level: 1 }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(landing);
      expect(authorization).toEqual(["Bearer token-for-role"]);
      expect(portalMenu().getByText(confirmedUser.email)).toBeInTheDocument();
      const menu = within(
        screen.getByRole("navigation", { name: "Menu principal" }),
      );
      expect(
        menu
          .getAllByRole("link")
          .map((link) => [link.textContent, link.getAttribute("href")]),
      ).toEqual(
        menuForRole(role).map((entry) => [
          navigationLabel(entry, role),
          entry.path,
        ]),
      );
    },
  );

  it.each(["/painel", "/contratos"])(
    "denies a confirmed seller access to %s",
    async (restrictedPath) => {
      const seller = {
        ...manager,
        email: "seller@example.test",
        role: "SELLER",
      };
      server.use(http.get(currentUserUrl, () => HttpResponse.json(seller)));
      writeSessionToken("seller-token");
      await router.navigate(restrictedPath);

      render(<AppProviders />);

      expect(
        await screen.findByRole("heading", {
          name: "Você não tem acesso a esta página",
        }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(restrictedPath);
      expect(
        screen.getByRole("link", { name: "Ir para a página inicial" }),
      ).toHaveAttribute("href", "/clientes");
      expect(portalMenu().getByText(seller.email)).toBeInTheDocument();
      expect(
        within(screen.getByRole("navigation", { name: "Menu principal" }))
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual(menuForRole("SELLER").map((entry) => entry.path));
    },
  );

  it("restores a confirmed session after the app remounts", async () => {
    let requests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        requests += 1;
        return HttpResponse.json(manager);
      }),
    );
    writeSessionToken("token-manager");
    await router.navigate("/painel");

    const firstMount = render(<AppProviders />);
    expect(
      await screen.findByRole("heading", { name: GREETING }),
    ).toBeInTheDocument();
    firstMount.unmount();
    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: GREETING }),
    ).toBeInTheDocument();
    expect(requests).toBe(2);
    expect(readSessionToken()).toBe("token-manager");
    expect(router.state.location.pathname).toBe("/painel");
  });

  it("keeps the public not-found page outside the session boundary", async () => {
    let requests = 0;
    server.use(
      http.get(currentUserUrl, () => {
        requests += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    await router.navigate("/qualquer-coisa");

    render(<AppProviders />);

    expect(
      await screen.findByRole("heading", { name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(requests).toBe(0);
    expect(router.state.location.pathname).toBe("/qualquer-coisa");
  });

  it.each(roleCases)(
    "opens the real $role menu after sign-in without another session request",
    async ({ role, landing, title }) => {
      const token = "token-" + role.toLowerCase();
      const signedInUser = {
        ...manager,
        email: role.toLowerCase() + "@example.test",
        role,
      };
      const loginRequests: {
        body: unknown;
        authorization: string | null;
      }[] = [];
      let currentUserRequests = 0;
      server.use(
        http.get(currentUserUrl, () => {
          currentUserRequests += 1;
          return HttpResponse.json(signedInUser);
        }),
        http.post(
          "http://localhost:3001/api/v1/auth/login",
          async ({ request }) => {
            loginRequests.push({
              body: await request.json(),
              authorization: request.headers.get("authorization"),
            });
            return HttpResponse.json({ token, user: signedInUser });
          },
        ),
      );
      render(<AppProviders />);
      const user = userEvent.setup();
      await user.type(
        await screen.findByRole("textbox", { name: "E-mail" }),
        signedInUser.email,
      );
      await user.type(screen.getByLabelText("Senha"), "test-password");
      await user.click(screen.getByRole("button", { name: "Entrar" }));

      expect(
        await screen.findByRole("heading", { name: title, level: 1 }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(landing);
      expect(loginRequests).toEqual([
        {
          body: { email: signedInUser.email, password: "test-password" },
          authorization: null,
        },
      ]);
      expect(currentUserRequests).toBe(0);
      expect(readSessionToken()).toBe(token);
      expect(portalMenu().getByText(signedInUser.email)).toBeInTheDocument();
      expect(
        within(screen.getByRole("navigation", { name: "Menu principal" }))
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual(menuForRole(role).map((entry) => entry.path));
      expect(document.body).not.toHaveTextContent(token);
      expect(
        router.state.location.pathname + router.state.location.search,
      ).not.toContain(token);
      expect(
        router.state.location.pathname + router.state.location.search,
      ).not.toContain("test-password");
    },
  );
});

describe("AppProviders when the browser blocks site data", () => {
  let restoreSessionStorage: () => void = () => undefined;

  beforeEach(() => {
    restoreSessionStorage = blockSessionStorage();
  });
  afterEach(() => restoreSessionStorage());

  it.each(["/", "/entrar"])(
    "opens %s on the sign-in form without asking for the current user",
    async (path) => {
      let currentUserRequests = 0;
      server.use(
        http.get(currentUserUrl, () => {
          currentUserRequests += 1;
          return HttpResponse.json(manager);
        }),
      );
      await router.navigate(path);

      render(<AppProviders />);

      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/entrar");
      expect(currentUserRequests).toBe(0);
    },
  );

  it("says sign-in is unavailable when the tab cannot keep the token", async () => {
    const token = "token-the-tab-cannot-keep";
    server.use(
      http.post("http://localhost:3001/api/v1/auth/login", () =>
        HttpResponse.json({ token, user: manager }),
      ),
    );
    await router.navigate("/entrar");
    render(<AppProviders />);
    const user = userEvent.setup();

    await user.type(
      await screen.findByRole("textbox", { name: "E-mail" }),
      manager.email,
    );
    await user.type(screen.getByLabelText("Senha"), "test-password");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Não foi possível entrar agora\. Tente novamente em instantes\.$/,
    );
    expect(router.state.location.pathname).toBe("/entrar");
    expect(
      screen.queryByRole("navigation", { name: "Menu principal" }),
    ).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(token);
  });
});
