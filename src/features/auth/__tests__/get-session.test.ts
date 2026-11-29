import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { createApiClient } from "@/shared/lib/api/create-client";
import { ApiContractError } from "@/shared/lib/api/errors";
import { server } from "@/shared/testing/msw/server";

import { getSession } from "../api/get-session";

const apiOrigin = "http://localhost:3001";
const meUrl = `${apiOrigin}/api/v1/auth/me`;
const user = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "FINANCE",
};

describe("getSession", () => {
  it("reads the current user from the API origin", async () => {
    const received: { method: string; url: string }[] = [];
    server.use(
      http.get(meUrl, ({ request }) => {
        received.push({ method: request.method, url: request.url });
        return HttpResponse.json(user);
      }),
    );
    const client = createApiClient({ baseUrl: apiOrigin });

    await expect(getSession(client)).resolves.toEqual(user);
    expect(received).toEqual([{ method: "GET", url: meUrl }]);
  });

  it("rejects a current user outside the contract", async () => {
    server.use(
      http.get(meUrl, () => HttpResponse.json({ ...user, role: "OWNER" })),
    );
    const client = createApiClient({ baseUrl: apiOrigin });

    await expect(getSession(client)).rejects.toBeInstanceOf(ApiContractError);
  });
});
