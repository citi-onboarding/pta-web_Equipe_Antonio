import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";

import { createApiClient } from "@/shared/lib/api/create-client";
import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { server } from "@/shared/testing/msw/server";

import { createApiUsersSource } from "../api/users-source";
import { usersQueryOptions } from "../queries/users-queries";
import { usersFixture } from "./users-fixtures";

const apiOrigin = "http://localhost:3001";

describe("users list boundary", () => {
  it("keeps only id, e-mail, role and seller code in the cache", async () => {
    server.use(
      http.get(`${apiOrigin}/api/v1/users`, () =>
        HttpResponse.json({
          users: usersFixture.map((user) => ({
            ...user,
            passwordHash: "hash",
            sessions: [{ token: "secret" }],
          })),
          total: 4,
        }),
      ),
    );
    const queryClient = createQueryClient();
    const options = usersQueryOptions(
      createApiUsersSource(createApiClient({ baseUrl: apiOrigin })),
    );

    await queryClient.fetchQuery(options);

    expect(queryClient.getQueryData(options.queryKey)).toEqual({
      users: usersFixture,
    });
  });
});
