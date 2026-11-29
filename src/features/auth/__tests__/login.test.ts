import { inspect } from "node:util";

import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { login } from "../api/login";

const apiOrigin = "http://localhost:3001";
const loginUrl = `${apiOrigin}/api/v1/auth/login`;
const user = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};

describe("login", () => {
  it("keeps the token out of the error when the signed-in user has an unknown role", async () => {
    const token = "private-token-value";
    server.use(
      http.post(loginUrl, () =>
        HttpResponse.json({ token, user: { ...user, role: "OWNER" } }),
      ),
    );
    const client = createApiClient({ baseUrl: apiOrigin });

    const failure = await login(client, {
      email: user.email,
      password: "secret",
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiContractError);
    expect(failure).toMatchObject({
      status: 200,
      issues: [expect.objectContaining({ path: ["user", "role"] })],
    });
    expect(JSON.stringify(failure)).not.toContain(token);
    expect(inspect(failure, { showHidden: true, depth: null })).not.toContain(
      token,
    );
  });

  it("posts the credentials to the sign-in route of the API origin", async () => {
    const received: { method: string; url: string; body: unknown }[] = [];
    server.use(
      http.post(loginUrl, async ({ request }) => {
        received.push({
          method: request.method,
          url: request.url,
          body: await request.json(),
        });
        return HttpResponse.json({ token: "token-a", user });
      }),
    );
    const client = createApiClient({ baseUrl: apiOrigin });

    await expect(
      login(client, { email: user.email, password: " secret " }),
    ).resolves.toEqual({ token: "token-a", user });
    expect(received).toEqual([
      {
        method: "POST",
        url: loginUrl,
        body: { email: user.email, password: " secret " },
      },
    ]);
  });

  it("rejects a response outside the contract", async () => {
    server.use(
      http.post(loginUrl, () =>
        HttpResponse.text("<html>Bad gateway</html>", { status: 200 }),
      ),
    );
    const client = createApiClient({ baseUrl: apiOrigin });

    await expect(
      login(client, { email: user.email, password: "secret" }),
    ).rejects.toBeInstanceOf(ApiContractError);
  });
});
