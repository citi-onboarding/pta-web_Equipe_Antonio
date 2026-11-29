import { describe, expect, it } from "vitest";

import { sessionUserSchema, signInResponseSchema } from "../types/session";

const user = {
  id: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  email: "fernanda@example.test",
  role: "MANAGER",
};

describe("sign-in response contract", () => {
  it("accepts a token with the signed-in user", () => {
    expect(signInResponseSchema.parse({ token: "token-a", user })).toEqual({
      token: "token-a",
      user,
    });
  });

  it.each([
    ["an empty token", { token: "", user }],
    [
      "a role outside the portal roles",
      { token: "token-a", user: { ...user, role: "OWNER" } },
    ],
    [
      "a user without e-mail",
      { token: "token-a", user: { id: user.id, role: user.role } },
    ],
    ["no user", { token: "token-a" }],
    ["a body that is not an object", "<html>Bad gateway</html>"],
  ])("rejects %s", (_case, body) => {
    expect(signInResponseSchema.safeParse(body).success).toBe(false);
  });
});

describe("current user contract", () => {
  it("accepts the user returned by the current-user route", () => {
    expect(sessionUserSchema.parse(user)).toEqual(user);
  });

  it("rejects a role outside the portal roles", () => {
    expect(
      sessionUserSchema.safeParse({ ...user, role: "OWNER" }).success,
    ).toBe(false);
  });
});
