import { onlineManager, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
import { keepPortalMenuOpen } from "@/shared/testing/portal-shell";

import { LoginPage } from "../routes/login-page";
import { PortalClientsContext } from "./portal-clients";
import { SessionBoundary } from "./session-boundary";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

const apiOrigin = "http://localhost:3001";
const currentUserUrl = apiOrigin + "/api/v1/auth/me";
const manager = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};
const draft = "pedido pela metade";

type Outcome = "same-user" | "503" | "401";

/** The session loader is any status outside the header, which holds the ERP sync badge. */
function sessionLoadersOnScreen() {
  return screen
    .queryAllByRole("status")
    .filter((element) => element.closest("header") === null);
}

function holdResponse() {
  let release: () => void = () => undefined;
  const pending = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { pending, release };
}

function DraftPage() {
  return (
    <>
      <h1>Painel</h1>
      <label>
        Observação
        <input />
      </label>
    </>
  );
}

async function renderConfirmedDraft(outcome: Outcome) {
  const recheck = holdResponse();
  let requests = 0;
  server.use(
    http.get(currentUserUrl, async () => {
      requests += 1;
      if (requests === 1) {
        return HttpResponse.json(manager);
      }
      await recheck.pending;
      return outcome === "same-user"
        ? HttpResponse.json(manager)
        : HttpResponse.json({}, { status: Number(outcome) });
    }),
  );
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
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
        children: [{ path: "painel", element: <DraftPage /> }],
      },
    ],
    { initialEntries: ["/painel"] },
  );
  writeSessionToken("token-manager");
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  await userEvent.type(
    await screen.findByRole("textbox", { name: "Observação" }),
    draft,
  );
  return { queryClient, router, recheck, requests: () => requests };
}

const triggers = {
  "an invalidation of every query": (
    queryClient: ReturnType<typeof createQueryClient>,
  ) => queryClient.invalidateQueries(),
  "the connection coming back": async (
    queryClient: ReturnType<typeof createQueryClient>,
  ) => {
    await queryClient.invalidateQueries({
      queryKey: sessionQueryKey,
      refetchType: "none",
    });
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
  },
};

function expectDraftStillOnScreen() {
  expect(screen.getByRole("textbox", { name: "Observação" })).toHaveValue(
    draft,
  );
  expect(
    screen.getByRole("navigation", { name: "Menu principal" }),
  ).toBeVisible();
  expect(sessionLoadersOnScreen()).toEqual([]);
  expect(
    screen.queryByText("Não foi possível conectar ao portal agora."),
  ).not.toBeInTheDocument();
}

afterEach(() => {
  onlineManager.setOnline(true);
  sessionStorage.clear();
});

describe("background session re-check", () => {
  it.each(Object.entries(triggers))(
    "keeps the open page and its typed value during a re-check caused by %s",
    async (_name, trigger) => {
      const { queryClient, recheck, requests } =
        await renderConfirmedDraft("same-user");

      try {
        void trigger(queryClient);
        await waitFor(() => expect(requests()).toBe(2));
        expectDraftStillOnScreen();
      } finally {
        recheck.release();
      }
      await waitFor(() =>
        expect(queryClient.isFetching({ queryKey: sessionQueryKey })).toBe(0),
      );
      expectDraftStillOnScreen();
    },
  );

  it("keeps the open page when the re-check fails with a 5xx", async () => {
    const { queryClient, recheck, requests } =
      await renderConfirmedDraft("503");

    void queryClient.invalidateQueries();
    recheck.release();
    await waitFor(() => expect(requests()).toBe(3));
    await waitFor(() =>
      expect(queryClient.isFetching({ queryKey: sessionQueryKey })).toBe(0),
    );
    expectDraftStillOnScreen();
    expect(readSessionToken()).toBe("token-manager");
  });

  it("ends the session when the re-check answers 401", async () => {
    const { queryClient, router, recheck } = await renderConfirmedDraft("401");

    void queryClient.invalidateQueries();
    recheck.release();

    expect(
      await screen.findByRole("heading", { name: "Entrar no portal" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/entrar");
    expect(readSessionToken()).toBeNull();
    expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
  });
});
