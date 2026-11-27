import { describe, expect, it } from "vitest";

import { authRoles } from "@/features/auth/types/session";

import { landingByRole } from "./navigation";

describe("portal roles", () => {
  it("accepts in the session contract exactly the roles that have a landing page", () => {
    expect([...authRoles].sort()).toEqual(Object.keys(landingByRole).sort());
  });
});
