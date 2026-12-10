import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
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
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "../session/portal-clients";
import { LoginPage } from "./login-page";

const apiOrigin = "http://localhost:3001";
const loginUrl = apiOrigin + "/api/v1/auth/login";
const signedInUser = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};

function renderLogin(timeoutMs?: number) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: {
      retryDelay: 0,
    },
  });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin, timeoutMs }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: () => ({ Authorization: "Bearer stale-token" }),
    }),
  };
  const router = createMemoryRouter(
    [
      { path: "/entrar", element: <LoginPage /> },
      { path: "/clientes", element: <h1>Clientes</h1> },
      { path: "/painel", element: <h1>Painel</h1> },
      { path: "/usuarios", element: <h1>Usuários</h1> },
    ],
    { initialEntries: ["/entrar"] },
  );

  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );

  return { router, queryClient };
}

async function fillAndSubmit(password: string) {
  const user = userEvent.setup();
  await user.type(
    await screen.findByRole("textbox", { name: "E-mail" }),
    signedInUser.email,
  );
  await user.type(screen.getByLabelText("Senha"), password);
  await user.click(screen.getByRole("button", { name: "Entrar" }));
}

/** After a failed attempt the typed password stays in its field, masked. */
function expectKeptPassword(password: string) {
  const field = screen.getByLabelText("Senha");
  expect(field).toHaveValue(password);
  expect(field).toHaveAttribute("type", "password");
  expect(screen.getByRole("button", { name: "Mostrar senha" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
}

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

afterEach(() => {
  onlineManager.setOnline(true);
  sessionStorage.clear();
});

describe("sign-in page content", () => {
  it("shows the brand, the headline and the form of the approved prototype", async () => {
    renderLogin();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Pedidos, crédito e carteira no mesmo lugar.",
      }),
    ).toHaveClass("font-display");
    expect(
      screen.getByText("Materiais elétricos com entrega no Nordeste."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Entrar" }),
    ).toBeInTheDocument();
    const main = within(screen.getByRole("main"));
    expect(
      main.getAllByRole("img").map((image) => image.getAttribute("aria-label")),
    ).toEqual(["DistriLux", "CITi"]);
    expect(main.getByRole("img", { name: "DistriLux" })).toHaveAttribute(
      "viewBox",
      "0 0 291 58",
    );
  });

  it.each([null, "light", "dark"])(
    "stays dark with the portal theme set to %s",
    async (theme) => {
      if (theme) document.documentElement.dataset.theme = theme;
      try {
        renderLogin();

        const main = await screen.findByRole("main");
        expect(main).toHaveAttribute("data-theme", "dark");
        // The text color inherited from the body is the light theme's.
        expect(main).toHaveClass("text-ink", "bg-palco");
      } finally {
        delete document.documentElement.dataset.theme;
      }
    },
  );

  it("reaches the form first and the pause control last with Tab", async () => {
    const user = userEvent.setup();
    renderLogin();
    await screen.findByRole("textbox", { name: "E-mail" });

    const stops = [
      screen.getByRole("textbox", { name: "E-mail" }),
      screen.getByLabelText("Senha"),
      screen.getByRole("button", { name: "Mostrar senha" }),
      screen.getByRole("button", { name: "Entrar" }),
      screen.getByRole("button", { name: "Pausar animação" }),
    ];
    for (const stop of stops) {
      await user.tab();
      expect(stop).toHaveFocus();
    }
  });
});

describe("sign-in page", () => {
  it("says sign-in is unavailable at once when the browser is offline, and sends nothing when it reconnects", async () => {
    const requests: unknown[] = [];
    server.use(
      http.post(loginUrl, async ({ request }) => {
        requests.push(await request.json());
        // What fetch does with the browser offline.
        return HttpResponse.error();
      }),
    );
    const { router } = renderLogin();
    onlineManager.setOnline(false);

    await fillAndSubmit("secret");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Não foi possível entrar agora\. Tente novamente em instantes\.$/,
    );
    expect(screen.getByRole("button", { name: "Entrar" })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(requests).toHaveLength(1);

    onlineManager.setOnline(true);
    // Proves the failed sign-in is not resumed; no condition waits for an absence.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

    expect(requests).toHaveLength(1);
    expect(router.state.location.pathname).toBe("/entrar");
    expect(readSessionToken()).toBeNull();
  });

  it("keeps the form and what was typed when the connection comes back while the session is unavailable", async () => {
    const recheck = holdResponse();
    let currentUserRequests = 0;
    server.use(
      http.get(apiOrigin + "/api/v1/auth/me", async () => {
        currentUserRequests += 1;
        if (currentUserRequests > 2) {
          await recheck.pending;
        }
        return HttpResponse.json({}, { status: 503 });
      }),
    );
    writeSessionToken("kept-token");
    const { queryClient } = renderLogin();
    const user = userEvent.setup();
    await user.type(
      await screen.findByRole("textbox", { name: "E-mail" }),
      signedInUser.email,
    );
    await user.type(screen.getByLabelText("Senha"), "secret");
    expect(currentUserRequests).toBe(2);

    onlineManager.setOnline(false);
    onlineManager.setOnline(true);

    try {
      await waitFor(() => expect(currentUserRequests).toBe(3));
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "E-mail" })).toHaveValue(
        signedInUser.email,
      );
      expect(screen.getByLabelText("Senha")).toHaveValue("secret");
    } finally {
      recheck.release();
    }
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole("textbox", { name: "E-mail" })).toHaveValue(
      signedInUser.email,
    );
    expect(screen.getByLabelText("Senha")).toHaveValue("secret");
    expect(readSessionToken()).toBe("kept-token");
  });

  it("posts credentials without authorization and opens the role landing page", async () => {
    const requests: { body: unknown; authorization: string | null }[] = [];
    server.use(
      http.post(loginUrl, async ({ request }) => {
        requests.push({
          body: await request.json(),
          authorization: request.headers.get("authorization"),
        });
        return HttpResponse.json({
          token: "token-manager",
          user: signedInUser,
        });
      }),
    );
    const { router, queryClient } = renderLogin();
    queryClient.setQueryData(["stale", "private"], { owner: "previous user" });

    await fillAndSubmit("secret");

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toEqual({
      body: { email: signedInUser.email, password: "secret" },
      authorization: null,
    });
    await waitFor(() => expect(router.state.location.pathname).toBe("/painel"));
    expect(readSessionToken()).toBe("token-manager");
    expect(queryClient.getQueryData(sessionQueryKey)).toEqual(signedInUser);
    expect(queryClient.getQueryData(["stale", "private"])).toBeUndefined();
  });

  it("does not send an earlier token on a successful new sign-in", async () => {
    const authorization: (string | null)[] = [];
    server.use(
      http.get(apiOrigin + "/api/v1/auth/me", () =>
        HttpResponse.json({}, { status: 503 }),
      ),
      http.post(loginUrl, ({ request }) => {
        authorization.push(request.headers.get("authorization"));
        return HttpResponse.json({ token: "new-token", user: signedInUser });
      }),
    );
    writeSessionToken("earlier-token");
    const { router } = renderLogin();
    expect(
      await screen.findByRole("heading", { name: "Entrar" }),
    ).toBeInTheDocument();
    expect(readSessionToken()).toBe("earlier-token");

    await fillAndSubmit("secret");

    await waitFor(() => expect(router.state.location.pathname).toBe("/painel"));
    expect(authorization).toEqual([null]);
    expect(readSessionToken()).toBe("new-token");
  });

  it("shows a safe message for a rejected sign-in and clears an earlier token", async () => {
    const requests: { authorization: string | null }[] = [];
    server.use(
      http.get(apiOrigin + "/api/v1/auth/me", () =>
        HttpResponse.json({}, { status: 503 }),
      ),
      http.post(loginUrl, async ({ request }) => {
        requests.push({
          authorization: request.headers.get("authorization"),
        });
        return HttpResponse.json(
          {
            detail: "private upstream detail",
            requestId: "private-request",
            stack: "private-stack",
          },
          { status: 401 },
        );
      }),
    );
    writeSessionToken("stale-token");
    const { router } = renderLogin();

    expect(readSessionToken()).toBe("stale-token");
    await fillAndSubmit("wrong-password");

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0].authorization).toBeNull();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/^E-mail ou senha incorretos$/);
    expect(alert).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "E-mail" })).toHaveValue(
      signedInUser.email,
    );
    expectKeptPassword("wrong-password");
    expect(readSessionToken()).toBeNull();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(document.body).not.toHaveTextContent("private upstream detail");
    expect(document.body).not.toHaveTextContent("private-request");
    expect(document.body).not.toHaveTextContent("private-stack");
  });

  it("shows a distinct message for too many attempts", async () => {
    const requests: unknown[] = [];
    server.use(
      http.post(loginUrl, async ({ request }) => {
        requests.push(await request.json());
        return HttpResponse.json(
          { detail: "private throttle detail", stack: "private-stack" },
          { status: 429 },
        );
      }),
    );
    const { router } = renderLogin();

    await fillAndSubmit("secret");

    await waitFor(() => expect(requests).toHaveLength(1));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /^Muitas tentativas\. Tente novamente em alguns minutos\.$/,
    );
    expect(alert).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "E-mail" })).toHaveValue(
      signedInUser.email,
    );
    expectKeptPassword("secret");
    expect(readSessionToken()).toBeNull();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(document.body).not.toHaveTextContent("private throttle detail");
    expect(document.body).not.toHaveTextContent("private-stack");
  });

  it("sends one request for two submissions in the same tick", async () => {
    let requestCount = 0;
    const response = holdResponse();
    server.use(
      http.post(loginUrl, async () => {
        requestCount += 1;
        await response.pending;
        return HttpResponse.json({
          token: "token-manager",
          user: signedInUser,
        });
      }),
    );
    const { router } = renderLogin();
    const user = userEvent.setup();
    await user.type(
      screen.getByRole("textbox", { name: "E-mail" }),
      signedInUser.email,
    );
    await user.type(screen.getByLabelText("Senha"), "secret");
    const button = screen.getByRole("button", { name: "Entrar" });
    button.focus();
    const form = screen.getByRole("form", { name: "Entrar" });

    fireEvent.submit(form);
    fireEvent.submit(form);

    try {
      await waitFor(() => expect(requestCount).toBeGreaterThan(0));
      await act(async () => {
        await Promise.resolve();
      });
      expect(requestCount).toBe(1);
      expect(screen.getByRole("button", { name: "Entrando…" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).toHaveFocus();
    } finally {
      response.release();
      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/painel"),
      );
    }
  });

  it("hides a previous error while a new sign-in request is pending", async () => {
    let attempts = 0;
    const secondResponse = holdResponse();
    server.use(
      http.post(loginUrl, async () => {
        attempts += 1;
        if (attempts === 1) {
          return HttpResponse.json({}, { status: 503 });
        }
        await secondResponse.pending;
        return HttpResponse.json({
          token: "token-manager",
          user: signedInUser,
        });
      }),
    );
    const { router } = renderLogin();
    await fillAndSubmit("secret");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível entrar agora. Tente novamente em instantes.",
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Senha"), "secret");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    try {
      await waitFor(() => expect(attempts).toBe(2));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Entrando…" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
    } finally {
      secondResponse.release();
      await waitFor(() =>
        expect(router.state.location.pathname).toBe("/painel"),
      );
    }
  });

  it.each([
    { role: "SELLER", landing: "/clientes" },
    { role: "FINANCE", landing: "/painel" },
    { role: "ADMIN", landing: "/usuarios" },
  ])(
    "opens the $role landing page after sign-in",
    async ({ role, landing }) => {
      server.use(
        http.post(loginUrl, () =>
          HttpResponse.json({
            token: "token-for-role",
            user: { ...signedInUser, role },
          }),
        ),
      );
      const { router } = renderLogin();

      await fillAndSubmit("secret");

      await waitFor(() => expect(router.state.location.pathname).toBe(landing));
      expect(readSessionToken()).toBe("token-for-role");
    },
  );

  it.each([
    "bad-request",
    "service-unavailable",
    "invalid-contract",
    "network",
    "timeout",
  ] as const)(
    "shows the safe unavailable message after %s",
    async (failure) => {
      server.use(
        http.post(loginUrl, async () => {
          if (failure === "network") {
            return HttpResponse.error();
          }
          if (failure === "timeout") {
            await delay(150);
            return HttpResponse.json({
              token: "late-token",
              user: signedInUser,
            });
          }
          if (failure === "invalid-contract") {
            return HttpResponse.text("<html>private contract response</html>");
          }
          return HttpResponse.json(
            {
              detail: "private failure detail",
              requestId: "private-request",
              stack: "private-stack",
            },
            { status: failure === "bad-request" ? 400 : 503 },
          );
        }),
      );
      const { router } = renderLogin(failure === "timeout" ? 20 : undefined);

      await fillAndSubmit("secret");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(
        /^Não foi possível entrar agora\. Tente novamente em instantes\.$/,
      );
      expect(alert).toHaveFocus();
      expect(screen.getByRole("textbox", { name: "E-mail" })).toHaveValue(
        signedInUser.email,
      );
      expectKeptPassword("secret");
      expect(readSessionToken()).toBeNull();
      expect(router.state.location.pathname).toBe("/entrar");
      expect(document.body).not.toHaveTextContent("private failure detail");
      expect(document.body).not.toHaveTextContent("private-request");
      expect(document.body).not.toHaveTextContent("private-stack");
      expect(document.body).not.toHaveTextContent("private contract response");
    },
  );

  it("uses the same credential message and focus for two rejected e-mails", async () => {
    const attempts: unknown[] = [];
    server.use(
      http.post(loginUrl, async ({ request }) => {
        attempts.push(await request.json());
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    renderLogin();
    await fillAndSubmit("wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^E-mail ou senha incorretos$/,
    );
    const user = userEvent.setup();
    const email = screen.getByRole("textbox", { name: "E-mail" });
    await user.clear(email);
    await user.type(email, "unknown@example.test");
    await user.clear(screen.getByLabelText("Senha"));
    await user.type(screen.getByLabelText("Senha"), "secret");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(attempts).toHaveLength(2));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/^E-mail ou senha incorretos$/);
    expect(alert).toHaveFocus();
    expect(email).toHaveValue("unknown@example.test");
    expectKeptPassword("secret");
  });

  it.each([401, 429, 503])(
    "discards an earlier token when sign-in fails with %i",
    async (status) => {
      const authorization: (string | null)[] = [];
      server.use(
        http.get(apiOrigin + "/api/v1/auth/me", () =>
          HttpResponse.json({}, { status: 503 }),
        ),
        http.post(loginUrl, ({ request }) => {
          authorization.push(request.headers.get("authorization"));
          return HttpResponse.json({}, { status });
        }),
      );
      writeSessionToken("earlier-token");
      const { router } = renderLogin();
      expect(
        await screen.findByRole("heading", { name: "Entrar" }),
      ).toBeInTheDocument();
      expect(readSessionToken()).toBe("earlier-token");

      await fillAndSubmit("wrong-password");

      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(authorization).toEqual([null]);
      expect(readSessionToken()).toBeNull();
      expect(router.state.location.pathname).toBe("/entrar");
    },
  );

  it.each(["success", "rejected"] as const)(
    "keeps the password and token out of the console, address and page after %s",
    async (outcome) => {
      const password = "private-password-value";
      const token = "private-token-value";
      const methods = ["log", "info", "warn", "error", "debug"] as const;
      const spies = methods.map((method) => vi.spyOn(console, method));
      try {
        server.use(
          http.get(apiOrigin + "/api/v1/auth/me", () =>
            HttpResponse.json({}, { status: 503 }),
          ),
          http.post(loginUrl, () =>
            outcome === "success"
              ? HttpResponse.json({ token, user: signedInUser })
              : HttpResponse.json({}, { status: 401 }),
          ),
        );
        if (outcome === "rejected") {
          writeSessionToken(token);
        }
        const { router } = renderLogin();
        await fillAndSubmit(password);
        if (outcome === "success") {
          await waitFor(() =>
            expect(router.state.location.pathname).toBe("/painel"),
          );
          expect(readSessionToken()).toBe(token);
        } else {
          expect(await screen.findByRole("alert")).toHaveTextContent(
            "E-mail ou senha incorretos",
          );
          expect(readSessionToken()).toBeNull();
          expectKeptPassword(password);
        }
        const address =
          router.state.location.pathname +
          router.state.location.search +
          router.state.location.hash;
        const consoleText = spies
          .flatMap((spy) => spy.mock.calls)
          .flatMap((call) => call)
          .map((value) => {
            if (value instanceof Error) {
              return value.stack ?? value.message;
            }
            try {
              return JSON.stringify(value) ?? String(value);
            } catch {
              return String(value);
            }
          })
          .join(" ");
        expect(address).not.toContain(password);
        expect(address).not.toContain(token);
        expect(address).not.toContain("password=");
        expect(document.body).not.toHaveTextContent(password);
        expect(document.body).not.toHaveTextContent(token);
        expect(consoleText).not.toContain(password);
        expect(consoleText).not.toContain(token);
      } finally {
        spies.forEach((spy) => spy.mockRestore());
      }
    },
  );
});
