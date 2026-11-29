import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import {
  sessionAuthHeaders,
  writeSessionToken,
} from "@/shared/lib/session-token";
import { server } from "@/shared/testing/msw/server";

import { sessionQueryOptions } from "../queries/session-query";

const apiOrigin = "http://localhost:3001";
const meUrl = `${apiOrigin}/api/v1/auth/me`;
const user = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};

function protectedClient() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: sessionAuthHeaders,
  });
}

function testQueryClient() {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    queries: { ...queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  return queryClient;
}

afterEach(() => {
  sessionStorage.clear();
});

describe("sessionQueryOptions", () => {
  it("uses a stable key for the signed-in session", () => {
    expect(sessionQueryOptions(protectedClient()).queryKey).toEqual([
      "auth",
      "session",
    ]);
  });

  it("requests the current user with the tab's token as a Bearer header", async () => {
    const authorization: (string | null)[] = [];
    server.use(
      http.get(meUrl, ({ request }) => {
        authorization.push(request.headers.get("authorization"));
        return HttpResponse.json(user);
      }),
    );
    writeSessionToken("token-a");

    await expect(
      testQueryClient().fetchQuery(sessionQueryOptions(protectedClient())),
    ).resolves.toEqual(user);
    expect(authorization).toEqual(["Bearer token-a"]);
  });

  it("does not retry when the API rejects the session", async () => {
    let calls = 0;
    server.use(
      http.get(meUrl, () => {
        calls += 1;
        return HttpResponse.json(
          { title: "Unauthorized", status: 401 },
          { status: 401 },
        );
      }),
    );
    writeSessionToken("token-a");

    await expect(
      testQueryClient().fetchQuery(sessionQueryOptions(protectedClient())),
    ).rejects.toThrow();
    expect(calls).toBe(1);
  });

  it("retries once when the API is unavailable", async () => {
    let calls = 0;
    server.use(
      http.get(meUrl, () => {
        calls += 1;
        return HttpResponse.json(
          { title: "Service Unavailable", status: 503 },
          { status: 503 },
        );
      }),
    );
    writeSessionToken("token-a");

    await expect(
      testQueryClient().fetchQuery(sessionQueryOptions(protectedClient())),
    ).rejects.toThrow();
    expect(calls).toBe(2);
  });
});
