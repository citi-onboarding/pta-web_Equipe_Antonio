import type { ApiClient } from "@/shared/lib/api/create-client";

import { userListSchema } from "../types/users";

/** Every portal account (ADMIN only; the API checks the role). */
export function getUsers(client: ApiClient, signal?: AbortSignal) {
  return client.request("api/v1/users", { schema: userListSchema, signal });
}
