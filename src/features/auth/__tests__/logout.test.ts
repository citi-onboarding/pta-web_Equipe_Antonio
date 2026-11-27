import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { logout } from "../api/logout";

const apiOrigin = "http://localhost:3001";
const logoutUrl = `${apiOrigin}/api/v1/auth/logout`;

function createClient() {
  return createApiClient({
    baseUrl: apiOrigin,
    getAuthHeaders: () => ({ Authorization: "Bearer t-1" }),
  });
}

describe("logout", () => {
  it("posts once to the sign-out route with the session token and no body", async () => {
    const received: {
      method: string;
      url: string;
      authorization: string | null;
      body: string;
    }[] = [];
    server.use(
      http.post(logoutUrl, async ({ request }) => {
        received.push({
          method: request.method,
          url: request.url,
          authorization: request.headers.get("authorization"),
          body: await request.text(),
        });
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(logout(createClient())).resolves.toBeUndefined();
    expect(received).toEqual([
      {
        method: "POST",
        url: logoutUrl,
        authorization: "Bearer t-1",
        body: "",
      },
    ]);
  });

  it.each([
    { status: 401, title: "Unauthorized" },
    { status: 503, title: "Service Unavailable" },
  ])(
    "rejects with an ApiError when the API answers $status",
    async (answer) => {
      server.use(
        http.post(logoutUrl, () =>
          HttpResponse.json(
            { title: answer.title, status: answer.status },
            {
              status: answer.status,
              headers: { "Content-Type": "application/problem+json" },
            },
          ),
        ),
      );

      const failure = await logout(createClient()).catch(
        (error: unknown) => error,
      );

      expect(failure).toBeInstanceOf(ApiError);
      expect((failure as ApiError).status).toBe(answer.status);
    },
  );
});
