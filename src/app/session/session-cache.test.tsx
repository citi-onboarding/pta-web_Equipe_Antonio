import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, portalMenu } from "@/shared/testing/portal-shell";

import { menuForRole } from "../navigation";
import { CustomersPage } from "../routes/customers-page";
import { DashboardPage } from "../routes/dashboard-page";
import { LoginPage } from "../routes/login-page";
import { PortalClientsContext } from "./portal-clients";
import { SessionBoundary } from "./session-boundary";
import { SessionPage } from "./session-route-pages";

const config = vi.hoisted(() => ({
  noticesSource: "example" as "example" | "api",
}));

vi.mock("@/shared/lib/env/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/lib/env/env")>();
  return {
    env: {
      ...actual.env,
      get VITE_NOTICES_SOURCE() {
        return config.noticesSource;
      },
    },
  };
});

beforeEach(keepPortalMenuOpen);
beforeEach(() => {
  config.noticesSource = "example";
});
afterEach(() => {
  config.noticesSource = "example";
  localStorage.clear();
});

const apiOrigin = "http://localhost:3001";
const currentUserUrl = apiOrigin + "/api/v1/auth/me";
const loginUrl = apiOrigin + "/api/v1/auth/login";
const oldUser = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "old.manager@example.test",
  role: "MANAGER",
};
const newUser = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f71",
  email: "new.seller@example.test",
  role: "SELLER",
};
const firstSeller = { ...oldUser, role: "SELLER" as const };
const secondSeller = { ...newUser, role: "SELLER" as const };

/**
 * The session loader replaces the whole portal: any status outside the
 * header, which holds the ERP sync badge, and outside the page's own content,
 * where the dashboard shows its figures loading.
 */
function sessionLoadersOnScreen() {
  return screen
    .queryAllByRole("status")
    .filter(
      (element) =>
        element.closest("header") === null && element.closest("main") === null,
    );
}

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

async function seededQueryClient() {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  queryClient.setQueryData(sessionQueryKey, oldUser);
  queryClient.setQueryData(["private", "orders"], { owner: oldUser.email });
  await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
  return queryClient;
}

function renderSessionApp(
  queryClient: ReturnType<typeof createQueryClient>,
  path: string,
) {
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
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
    { initialEntries: [path] },
  );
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

describe("session cache replacement", () => {
  it("never shows the first seller's contract notice to the seller who signs in next", async () => {
    config.noticesSource = "api";
    const authCheck = holdResponse();
    const secondNotice = holdResponse();
    let secondNoticeReceived = false;
    server.use(
      http.get(currentUserUrl, async () => {
        await authCheck.pending;
        return HttpResponse.json({}, { status: 401 });
      }),
      http.post(loginUrl, () =>
        HttpResponse.json({ token: "second-token", user: secondSeller }),
      ),
      http.get(apiOrigin + "/api/v1/notices", async ({ request }) => {
        if (request.headers.get("authorization") === "Bearer first-token") {
          return HttpResponse.json({
            asOf: "2026-12-04",
            notices: [
              {
                kind: "contract_notice",
                title: "Prazo de aviso de contrato",
                detail: "Contrato EX-2026-101: aviso da primeira sessão.",
                referenceDate: "2026-12-16",
                link: "/clientes/EX-C-1",
              },
            ],
          });
        }
        secondNoticeReceived = true;
        await secondNotice.pending;
        return HttpResponse.json({
          asOf: "2026-12-04",
          notices: [
            {
              kind: "contract_notice",
              title: "Prazo de aviso de contrato",
              detail: "Contrato EX-2026-102: aviso da segunda sessão.",
              referenceDate: "2026-12-17",
              link: "/clientes/EX-C-2",
            },
          ],
        });
      }),
    );
    const queryClient = createQueryClient();
    queryClient.setQueryData(sessionQueryKey, firstSeller);
    await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
    writeSessionToken("first-token");
    renderSessionApp(queryClient, "/clientes");

    try {
      expect(
        await screen.findByText(
          "Contrato EX-2026-101: aviso da primeira sessão.",
        ),
      ).toBeInTheDocument();
    } finally {
      authCheck.release();
    }

    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(readSessionToken()).toBeNull());
    await userEvent.type(
      screen.getByRole("textbox", { name: "E-mail" }),
      secondSeller.email,
    );
    await userEvent.type(screen.getByLabelText("Senha"), "invented-password");
    await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
    expect(
      await screen.findByRole("heading", { name: "Clientes" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(secondNoticeReceived).toBe(true));
    expect(
      screen.queryByText("Contrato EX-2026-101: aviso da primeira sessão."),
    ).not.toBeInTheDocument();

    secondNotice.release();
    expect(
      await screen.findByText("Contrato EX-2026-102: aviso da segunda sessão."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Contrato EX-2026-101: aviso da primeira sessão."),
    ).not.toBeInTheDocument();
  });

  it.each(["/painel", "/entrar"])(
    "keeps the confirmed cached user while re-checking from %s and clears all loaded data after 401",
    async (path) => {
      const response = holdResponse();
      let currentUserRequests = 0;
      server.use(
        http.get(currentUserUrl, async () => {
          currentUserRequests += 1;
          await response.pending;
          return HttpResponse.json({}, { status: 401 });
        }),
      );
      const queryClient = await seededQueryClient();
      expect(queryClient.getQueryData(sessionQueryKey)).toEqual(oldUser);
      writeSessionToken("old-token");
      const router = renderSessionApp(queryClient, path);

      try {
        await waitFor(() => expect(currentUserRequests).toBe(1));
        expect(sessionLoadersOnScreen()).toEqual([]);
        expect(portalMenu().getByText(oldUser.email)).toBeInTheDocument();
        expect(
          screen.getByRole("navigation", { name: "Menu principal" }),
        ).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/painel");
      } finally {
        response.release();
      }

      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      expect(readSessionToken()).toBeNull();
      expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
      expect(queryClient.getQueryData(["private", "orders"])).toBeUndefined();
      expect(router.state.location.pathname).toBe("/entrar");
    },
  );

  it("replaces the first user's cache and menu when a second user signs in", async () => {
    let currentUserRequests = 0;
    const loginAuthorization: (string | null)[] = [];
    server.use(
      http.get(currentUserUrl, () => {
        currentUserRequests += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
      http.post(loginUrl, ({ request }) => {
        loginAuthorization.push(request.headers.get("authorization"));
        return HttpResponse.json({ token: "new-token", user: newUser });
      }),
      http.get(`${apiOrigin}/api/v1/customers/recent`, () =>
        HttpResponse.json({ customers: [] }),
      ),
    );
    const queryClient = await seededQueryClient();
    writeSessionToken("old-token");
    const router = renderSessionApp(queryClient, "/entrar");
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(readSessionToken()).toBeNull());
    const requestsBeforeLogin = currentUserRequests;
    const user = userEvent.setup();
    await user.type(
      screen.getByRole("textbox", { name: "E-mail" }),
      newUser.email,
    );
    await user.type(screen.getByLabelText("Senha"), "seller-secret");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(
      await screen.findByRole("heading", { name: "Clientes" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/clientes");
    expect(loginAuthorization).toEqual([null]);
    expect(readSessionToken()).toBe("new-token");
    expect(queryClient.getQueryData(sessionQueryKey)).toEqual(newUser);
    expect(queryClient.getQueryData(["private", "orders"])).toBeUndefined();
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.queryKey),
    ).toEqual([
      sessionQueryKey,
      ["erp-sync-status"],
      // The new user's own, empty history of opened customers.
      ["customer-lookup", "opened-history", newUser.id],
      ["customer-lookup", expect.stringMatching(/^(api|example)$/), "recent"],
    ]);
    expect(
      queryClient.getQueryData([
        "customer-lookup",
        "opened-history",
        newUser.id,
      ]),
    ).toEqual([]);
    expect(currentUserRequests).toBe(requestsBeforeLogin);
    expect(portalMenu().getByText(newUser.email)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(oldUser.email);
    expect(
      within(screen.getByRole("navigation", { name: "Menu principal" }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(menuForRole("SELLER").map((entry) => entry.path));
  });
});
