import type { ApiClient } from "@/shared/lib/api/create-client";

import { signInResponseSchema } from "../types/session";

export type SignInCredentials = { email: string; password: string };

export function login(client: ApiClient, credentials: SignInCredentials) {
  return client.request("api/v1/auth/login", {
    method: "POST",
    body: credentials,
    schema: signInResponseSchema,
  });
}
