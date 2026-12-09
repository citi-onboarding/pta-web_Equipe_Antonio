import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";
import { keepPortalMenuOpen, openAccount } from "@/shared/testing/portal-shell";

import { portalRoutes } from "../router";
import { PortalClientsContext } from "../session/portal-clients";

beforeEach(keepPortalMenuOpen);
afterEach(() => localStorage.clear());

const apiOrigin = "http://localhost:3001";

afterEach(() => sessionStorage.clear());

it("does not ask for the ERP status after Sair", async () => {
  const sent: (string | null)[] = [];
  server.use(
    http.get(`${apiOrigin}/api/v1/erp-sync/status`, ({ request }) => {
      sent.push(request.headers.get("authorization"));
      return HttpResponse.json({
        lastSucceededAt: new Date().toISOString(),
        lastAttemptAt: null,
        lastOutcome: null,
        lastFailureKind: null,
        cooldownUntil: null,
      });
    }),
    http.post(
      `${apiOrigin}/api/v1/auth/logout`,
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryKey, {
    id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
    role: "SELLER",
    email: "patricia@example.test",
  });
  writeSessionToken("token-seller");
  const router = createMemoryRouter(portalRoutes, {
    initialEntries: ["/clientes"],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider
        value={{
          publicClient: createApiClient({ baseUrl: apiOrigin }),
          protectedClient: createApiClient({
            baseUrl: apiOrigin,
            getAuthHeaders: sessionAuthHeaders,
          }),
        }}
      >
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
  );
  const header = screen.getByRole("banner");
  expect(
    await within(header).findByText(/ERP sincronizado hoje/),
  ).toBeInTheDocument();
  const before = sent.length;

  const signOut = await openAccount();
  await userEvent.click(signOut);
  await screen.findByRole("button", { name: /entrar/i });
  await new Promise((r) => setTimeout(r, 300));

  expect(router.state.location.pathname).toBe("/entrar");
  expect(sent.slice(before)).toEqual([]);
});
