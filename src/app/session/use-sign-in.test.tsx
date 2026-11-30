import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  readSessionToken,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { PortalClientsContext } from "./portal-clients";
import { useSignIn } from "./use-sign-in";

const apiOrigin = "http://localhost:3001";

afterEach(() => sessionStorage.clear());

describe("failed sign-in with an earlier session", () => {
  it("removes the old user's session and private cache when it discards the token", async () => {
    const queryClient = createQueryClient();
    const oldUser = {
      id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
      email: "old.manager@example.test",
      role: "MANAGER",
    };
    queryClient.setQueryData(sessionQueryKey, oldUser);
    queryClient.setQueryData(["private", "orders"], {
      owner: oldUser.email,
    });
    writeSessionToken("old-token");
    server.use(
      http.post(apiOrigin + "/api/v1/auth/login", () =>
        HttpResponse.json({}, { status: 401 }),
      ),
    );
    const clients = {
      publicClient: createApiClient({ baseUrl: apiOrigin }),
      protectedClient: createApiClient({ baseUrl: apiOrigin }),
    };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <PortalClientsContext.Provider value={clients}>
          <MemoryRouter>{children}</MemoryRouter>
        </PortalClientsContext.Provider>
      </QueryClientProvider>
    );
    const { result } = renderHook(() => useSignIn(), { wrapper });

    expect(queryClient.getQueryData(sessionQueryKey)).toEqual(oldUser);
    expect(queryClient.getQueryData(["private", "orders"])).toEqual({
      owner: oldUser.email,
    });
    act(() =>
      result.current.onSubmit({
        email: "new.seller@example.test",
        password: "wrong-password",
      }),
    );

    await waitFor(() =>
      expect(result.current.message).toBe("E-mail ou senha incorretos"),
    );
    expect(readSessionToken()).toBeNull();
    expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
    expect(queryClient.getQueryData(["private", "orders"])).toBeUndefined();
  });
});
