import {
  focusManager,
  onlineManager,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { rememberSend } from "@/features/orders/lib/send-memory";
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

import { menuForRole } from "../navigation";
import { CustomersPage } from "../routes/customers-page";
import { DashboardPage } from "../routes/dashboard-page";
import { LoginPage } from "../routes/login-page";
import { PortalClientsContext } from "./portal-clients";
import { SessionBoundary } from "./session-boundary";
import { SessionPage } from "./session-route-pages";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

/** The dashboard's level-1 heading greets by the hour in Recife. */
const GREETING = /^(Bom dia|Boa tarde|Boa noite)$/;
const apiOrigin = "http://localhost:3001";
const currentUserUrl = `${apiOrigin}/api/v1/auth/me`;
const loginUrl = `${apiOrigin}/api/v1/auth/login`;
const logoutUrl = `${apiOrigin}/api/v1/auth/logout`;
const manager = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda.manager@example.test",
  role: "MANAGER",
};
const seller = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f71",
  email: "patricia.seller@example.test",
  role: "SELLER",
};

// Every request that reaches the API, in order, so a test can prove that no
// "who am I" request follows the sign-out request.
const events: string[] = [];
const logoutAuthorizations: (string | null)[] = [];

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function problem(status: number) {
  return HttpResponse.json(
    { title: "Problem", status },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

function answerApi(
  logout: () => Response | Promise<Response>,
  currentUser: () => Response = () => HttpResponse.json(manager),
) {
  server.use(
    http.get(currentUserUrl, () => {
      events.push("me");
      return currentUser();
    }),
    http.post(logoutUrl, ({ request }) => {
      events.push("logout");
      logoutAuthorizations.push(request.headers.get("authorization"));
      return logout();
    }),
  );
}

function renderSignedInManager({
  timeoutMs,
  confirmed = true,
}: { timeoutMs?: number; confirmed?: boolean } = {}) {
  const queryClient = createQueryClient();
  if (confirmed) {
    queryClient.setQueryData(sessionQueryKey, manager);
  } else {
    // The session is confirmed by GET /api/v1/auth/me; retry it without delay.
    queryClient.setDefaultOptions({
      queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
    });
  }
  queryClient.setQueryData(["private", "orders"], { owner: manager.email });
  writeSessionToken("old-token");
  // An order send this tab is following when the session ends.
  rememberSend(
    queryClient,
    "0f104afd-213b-4d73-a857-d24f8c047f7a",
    manager.id,
    {
      status: "DRAFT",
      history: 1,
      refusals: 0,
    },
  );
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
    }),
  };
  const router = createMemoryRouter(
    [
      { path: "/entrar", element: <LoginPage /> },
      {
        path: "/",
        element: <SessionBoundary />,
        children: [
          {
            path: "painel",
            element: (
              <SessionPage
                path="/painel"
                createPage={(user) => <DashboardPage role={user.role} />}
              />
            ),
          },
          {
            path: "clientes",
            element: (
              <SessionPage
                path="/clientes"
                createPage={(user) => (
                  <CustomersPage role={user.role} userId={user.id} />
                )}
              />
            ),
          },
        ],
      },
    ],
    { initialEntries: ["/painel"] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  return { queryClient, router };
}

async function expectSignedOut(
  queryClient: ReturnType<typeof createQueryClient>,
  router: ReturnType<typeof createMemoryRouter>,
) {
  expect(
    await screen.findByRole("heading", { name: "Entrar" }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/entrar");
  expect(readSessionToken()).toBeNull();
  expect(sessionStorage.getItem("distrilux-order-sends")).toBeNull();
  expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
  expect(queryClient.getQueryData(["private", "orders"])).toBeUndefined();
  expect(
    screen.queryByRole("navigation", { name: "Menu principal" }),
  ).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent(manager.email);
}

beforeEach(() => {
  events.length = 0;
  logoutAuthorizations.length = 0;
  server.use(
    http.get(`${apiOrigin}/api/v1/customers/recent`, () =>
      HttpResponse.json({ customers: [] }),
    ),
  );
});

const openChannels: BroadcastChannel[] = [];

// Another portal tab of the same browser, as the page sees it.
function otherTab() {
  const channel = new BroadcastChannel("distrilux-session");
  const received: unknown[] = [];
  channel.onmessage = (event: MessageEvent) => {
    received.push(event.data);
  };
  openChannels.push(channel);
  return { channel, received };
}

afterEach(() => {
  for (const channel of openChannels.splice(0)) {
    channel.close();
  }
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("portal sign-out", () => {
  it("ends the session with the tab token and leaves nothing behind", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { queryClient, router } = renderSignedInManager();
    expect(
      await screen.findByRole("heading", { level: 1, name: GREETING }),
    ).toBeInTheDocument();

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    expect(logoutAuthorizations).toEqual(["Bearer old-token"]);
    expect(events).toEqual(["logout"]);
  });

  it("discards the token before it clears the loaded data", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    const removeToken = vi.spyOn(Storage.prototype, "removeItem");
    const clearCache = vi.spyOn(queryClient, "clear");

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    const tokenRemovedAt = removeToken.mock.invocationCallOrder[0];
    const cacheClearedAt = clearCache.mock.invocationCallOrder[0];
    expect(tokenRemovedAt).toBeDefined();
    expect(cacheClearedAt).toBeDefined();
    expect(tokenRemovedAt).toBeLessThan(cacheClearedAt ?? 0);
  });

  it("never reveals the token in the page, the address or the console", async () => {
    const consoleCalls: unknown[][] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        consoleCalls.push(args);
      });
    }
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    expect(document.body).not.toHaveTextContent("old-token");

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    expect(document.body).not.toHaveTextContent("old-token");
    expect(router.state.location.search).toBe("");
    expect(router.state.location.hash).toBe("");
    expect(JSON.stringify(consoleCalls)).not.toContain("old-token");
  });

  it("signs out when the API says the session was already invalid", async () => {
    answerApi(() => problem(401));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it.each([
    {
      failure: "a server error",
      answer: () => problem(503),
      timeoutMs: undefined,
    },
    {
      failure: "a network failure",
      answer: () => HttpResponse.error(),
      timeoutMs: undefined,
    },
    {
      failure: "no answer within the time limit",
      answer: async () => {
        await delay(150);
        return new HttpResponse(null, { status: 204 });
      },
      timeoutMs: 20,
    },
  ])("signs out on $failure", async ({ answer, timeoutMs }) => {
    answerApi(answer);
    const { queryClient, router } = renderSignedInManager({ timeoutMs });
    await screen.findByRole("heading", { level: 1, name: GREETING });

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it("stops waiting for the API after 3 seconds and still signs out", async () => {
    answerApi(async () => {
      await delay("infinite");
      return new HttpResponse(null, { status: 204 });
    });
    // The client of the real portal: no shorter time limit of its own.
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    const startedAt = performance.now();

    await userEvent.click(await openAccount());

    expect(
      await screen.findByRole(
        "heading",
        { name: "Entrar" },
        { timeout: 5_000 },
      ),
    ).toBeInTheDocument();
    const elapsed = performance.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(2_900);
    expect(elapsed).toBeLessThan(5_000);
    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  }, 15_000);

  it("signs out while the browser is offline", async () => {
    answerApi(() => HttpResponse.error());
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    onlineManager.setOnline(false);

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it("sends one request and keeps keyboard focus while the sign-out is pending", async () => {
    const response = holdResponse();
    answerApi(async () => {
      await response.pending;
      return new HttpResponse(null, { status: 204 });
    });
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    const button = await openAccount();

    try {
      act(() => button.focus());
      await userEvent.keyboard("{Enter}");
      await userEvent.keyboard("{Enter}");

      const pendingButton = await portalMenu().findByRole("button", {
        name: "Saindo…",
      });
      expect(pendingButton).toHaveAttribute("aria-disabled", "true");
      expect(pendingButton).not.toHaveAttribute("disabled");
      expect(pendingButton).toHaveFocus();
      await waitFor(() => expect(events).toEqual(["logout"]));
    } finally {
      response.release();
    }

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it("sends one request when two clicks land in the same tick", async () => {
    const response = holdResponse();
    answerApi(async () => {
      await response.pending;
      return new HttpResponse(null, { status: 204 });
    });
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    const button = await openAccount();

    try {
      // Both clicks land in the same tick, before React re-renders the button
      // as pending, so the second one reaches the handler and only the
      // in-flight ref can stop a second request.
      fireEvent.click(button);
      fireEvent.click(button);

      await portalMenu().findByRole("button", {
        name: "Saindo…",
      });
      await waitFor(() => expect(events).toEqual(["logout"]));
    } finally {
      response.release();
    }

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it("signs out from the unavailable-session screen while the API is down", async () => {
    const response = holdResponse();
    answerApi(
      async () => {
        await response.pending;
        return problem(503);
      },
      () => problem(503),
    );
    const { queryClient, router } = renderSignedInManager({
      confirmed: false,
    });
    await screen.findByRole("heading", {
      level: 1,
      name: "Não foi possível conectar ao portal agora.",
    });
    expect(
      screen.getByRole("button", { name: "Tentar de novo" }),
    ).toBeInTheDocument();

    try {
      await userEvent.click(screen.getByRole("button", { name: "Sair" }));

      const pendingButton = await screen.findByRole("button", {
        name: "Saindo…",
      });
      expect(pendingButton).toHaveAttribute("aria-disabled", "true");
      expect(pendingButton).not.toHaveAttribute("disabled");
    } finally {
      response.release();
    }

    await expectSignedOut(queryClient, router);
    expect(logoutAuthorizations).toEqual(["Bearer old-token"]);
    expect(events).toEqual(["me", "me", "logout"]);
  });

  it("keeps internal pages closed when the user goes back after signing out", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    await userEvent.click(
      within(
        screen.getByRole("navigation", { name: "Menu principal" }),
      ).getByRole("link", { name: "Clientes" }),
    );
    await screen.findByRole("heading", { level: 1, name: "Clientes" });

    await userEvent.click(await openAccount());
    await screen.findByRole("heading", { name: "Entrar" });
    await act(() => router.navigate(-1));

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(
      screen.queryByRole("heading", { name: GREETING }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Clientes" }),
    ).not.toBeInTheDocument();
    expect(events).toEqual(["logout"]);
  });

  it("shows nothing of the manager to the seller who signs in next", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    server.use(
      http.post(loginUrl, () =>
        HttpResponse.json({ token: "seller-token", user: seller }),
      ),
    );
    const { queryClient } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    await userEvent.click(await openAccount());
    await screen.findByRole("heading", { name: "Entrar" });

    await userEvent.type(screen.getByLabelText("E-mail"), seller.email);
    await userEvent.type(screen.getByLabelText("Senha"), "senha-do-teste-1");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));

    const menu = await screen.findByRole("complementary");
    expect(await within(menu).findByText(seller.email)).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Menu principal" }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(menuForRole("SELLER").map((entry) => entry.path));
    expect(document.body).not.toHaveTextContent(manager.email);
    expect(queryClient.getQueryData(["private", "orders"])).toBeUndefined();
  });
});

describe("sign-out across tabs", () => {
  it("tells the other tabs who signed out, and nothing else", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const tab = otherTab();
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    await userEvent.click(await openAccount());

    await expectSignedOut(queryClient, router);
    await waitFor(() =>
      expect(tab.received).toEqual([
        { type: "signed-out", userId: manager.id },
      ]),
    );
    expect(JSON.stringify(tab.received)).not.toContain("old-token");
    expect(JSON.stringify(tab.received)).not.toContain(manager.email);
  });

  it("leaves when another tab of the same user signs out", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    otherTab().channel.postMessage({ type: "signed-out", userId: manager.id });

    await expectSignedOut(queryClient, router);
    expect(logoutAuthorizations).toEqual(["Bearer old-token"]);
    expect(events).toEqual(["logout"]);
  });

  it("leaves a duplicated tab even when its token was already ended", async () => {
    answerApi(() => problem(401));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    otherTab().channel.postMessage({ type: "signed-out", userId: manager.id });

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["logout"]);
  });

  it("does not tell the other tabs again after leaving because of one", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    const observer = otherTab();

    otherTab().channel.postMessage({ type: "signed-out", userId: manager.id });

    await expectSignedOut(queryClient, router);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(observer.received).toEqual([
      { type: "signed-out", userId: manager.id },
    ]);
  });

  it("keeps the session when a tab of another user signs out", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    const { router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    otherTab().channel.postMessage({ type: "signed-out", userId: seller.id });
    otherTab().channel.postMessage({ type: "unknown", userId: manager.id });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(router.state.location.pathname).toBe("/painel");
    expect(readSessionToken()).toBe("old-token");
    expect(
      screen.getByRole("heading", { level: 1, name: GREETING }),
    ).toBeInTheDocument();
    expect(events).toEqual([]);
  });

  it("checks the session when the tab comes back after a minute and leaves on 401", async () => {
    answerApi(
      () => new HttpResponse(null, { status: 204 }),
      () => problem(401),
    );
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    queryClient.setQueryData(sessionQueryKey, manager, {
      updatedAt: Date.now() - 61_000,
    });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await expectSignedOut(queryClient, router);
    expect(events).toEqual(["me"]);
  });

  it("keeps the page when the API fails as the tab comes back", async () => {
    answerApi(
      () => new HttpResponse(null, { status: 204 }),
      () => problem(503),
    );
    const { queryClient, router } = renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });
    queryClient.setQueryData(sessionQueryKey, manager, {
      updatedAt: Date.now() - 61_000,
    });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    // The session query retries once after a second before it gives up.
    await waitFor(
      () => {
        expect(events).toEqual(["me", "me"]);
        expect(queryClient.isFetching({ queryKey: sessionQueryKey })).toBe(0);
      },
      { timeout: 3_000 },
    );
    expect(
      screen.getByRole("heading", { level: 1, name: GREETING }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Carregando…")).not.toBeInTheDocument();
    expect(readSessionToken()).toBe("old-token");
    expect(router.state.location.pathname).toBe("/painel");
  });

  it("does not ask again when the tab comes back within a minute", async () => {
    answerApi(() => new HttpResponse(null, { status: 204 }));
    renderSignedInManager();
    await screen.findByRole("heading", { level: 1, name: GREETING });

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(events).toEqual([]);
  });
});
