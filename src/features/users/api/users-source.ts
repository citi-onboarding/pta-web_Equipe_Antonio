import type { ApiClient } from "@/shared/lib/api/create-client";

import { exampleUsers } from "../lib/example-users";
import type { UserList } from "../types/users";
import { getUsers } from "./get-users";

/** Where the accounts come from (VITE_USERS_SOURCE). */
export type UsersSource = {
  kind: "example" | "api";
  getUsers(signal?: AbortSignal): Promise<UserList>;
};

/** Real accounts from the portal API, sent with the client's session token. */
export function createApiUsersSource(client: ApiClient): UsersSource {
  return {
    kind: "api",
    getUsers: (signal) => getUsers(client, signal),
  };
}

/** Invented accounts, shown with the sample-data notice. */
export function createExampleUsersSource(): UsersSource {
  return {
    kind: "example",
    async getUsers(signal) {
      signal?.throwIfAborted();
      return exampleUsers;
    },
  };
}
