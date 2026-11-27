import type { ApiClient } from "@/shared/lib/api/create-client";

import { sessionUserSchema } from "../types/session";

export function getSession(client: ApiClient) {
  return client.request("api/v1/auth/me", { schema: sessionUserSchema });
}
