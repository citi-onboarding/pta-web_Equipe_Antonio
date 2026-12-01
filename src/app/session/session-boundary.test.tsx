import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { LoginPage } from "../routes/login-page";
import { PortalClientsContext } from "./portal-clients";
import { SessionBoundary } from "./session-boundary";

const apiOrigin = "http://localhost:3001";
const currentUserUrl = apiOrigin + "/api/v1/auth/me";

function renderWithShortSessionTimeout(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      timeoutMs: 20,
      getAuthHeaders: sessionAuthHeaders,
    }),
  };
  const router = createMemoryRouter(
    [
      { path: "/entrar", element: <LoginPage /> },
      {
        path: "/",
        element: <SessionBoundary />,
        children: [{ path: "painel", element: <h1>Painel</h1> }],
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

describe("session confirmation timeout", () => {
  it.each(["/painel", "/entrar"])(
    "keeps the token and shows the right fallback on %s",
    async (path) => {
      let requests = 0;
      server.use(
        http.get(currentUserUrl, async () => {
          requests += 1;
          await delay(150);
          return HttpResponse.json({
            id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
            email: "fernanda@example.test",
            role: "MANAGER",
          });
        }),
      );
      writeSessionToken("slow-token");
      const router = renderWithShortSessionTimeout(path);

      await waitFor(() => expect(requests).toBe(2), { timeout: 2_000 });
      expect(readSessionToken()).toBe("slow-token");
      expect(router.state.location.pathname).toBe(path);
      if (path === "/painel") {
        const heading = await screen.findByRole("heading", {
          level: 1,
          name: "Não foi possível conectar ao portal agora.",
        });
        expect(heading).toHaveClass("font-display");
        expect(screen.getByRole("alert")).toContainElement(heading);
        expect(heading).toHaveFocus();
        for (const name of ["Tentar de novo", "Sair"]) {
          expect(screen.getByRole("button", { name })).toHaveClass(
            "border-line-forte",
            "font-display",
          );
        }
      } else {
        expect(
          await screen.findByRole("heading", { name: "Entrar no portal" }),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole("button", { name: "Tentar de novo" }),
        ).not.toBeInTheDocument();
      }
    },
  );
});
