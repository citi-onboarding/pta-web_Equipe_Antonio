import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import type { PortalRole } from "../navigation";
import { portalRoutes } from "../router";
import { endRejectedSession } from "../session/end-rejected-session";
import { PortalClientsContext } from "../session/portal-clients";

export const apiOrigin = "http://localhost:3001";
export const signedInUserId = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";

/**
 * Mounts the production route tree in a memory router, signed in with `role`
 * (or signed out with `null`), with the real API clients pointed at MSW.
 * `reactStrictMode` mounts effects twice, as the development server does.
 */
export function renderPortal(
  role: PortalRole | null,
  path: string,
  { reactStrictMode = false }: { reactStrictMode?: boolean } = {},
) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  if (role) {
    queryClient.setQueryData(sessionQueryKey, {
      id: signedInUserId,
      email: "pessoa@example.test",
      role,
    });
    writeSessionToken("token");
  }
  const router = createMemoryRouter(portalRoutes, { initialEntries: [path] });
  const clients = {
    publicClient: createApiClient({ baseUrl: apiOrigin }),
    protectedClient: createApiClient({
      baseUrl: apiOrigin,
      getAuthHeaders: sessionAuthHeaders,
      onUnauthorized: (_response, requestAuthorization) =>
        endRejectedSession({
          queryClient,
          navigate: router.navigate,
          requestAuthorization,
        }),
    }),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={clients}>
        <RouterProvider router={router} />
      </PortalClientsContext.Provider>
    </QueryClientProvider>,
    { reactStrictMode },
  );
  return { router, queryClient };
}

export function main() {
  return within(screen.getByRole("main"));
}

export type RecordedRequest = { method: string; path: string; body: string };

/**
 * Records every request to the API whose path starts with one of `prefixes`,
 * with its body, until the returned `stop` is called.
 */
export function recordRequests(prefixes: readonly string[]) {
  const requests: RecordedRequest[] = [];
  const pending: Promise<void>[] = [];
  const listener = ({ request }: { request: Request }) => {
    const path = new URL(request.url).pathname;
    if (!prefixes.some((prefix) => path.startsWith(prefix))) return;
    const entry: RecordedRequest = { method: request.method, path, body: "" };
    requests.push(entry);
    pending.push(
      request
        .clone()
        .text()
        .then((body) => {
          entry.body = body;
        }),
    );
  };
  server.events.on("request:start", listener);
  return {
    requests,
    /** Waits for the bodies already seen to be read. */
    settled: () => Promise.all(pending),
    stop: () => server.events.removeListener("request:start", listener),
  };
}
