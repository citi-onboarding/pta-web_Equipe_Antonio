import { ApiError } from "@/shared/lib/api/errors";

export type SignInFailure = "credentials" | "throttled" | "unavailable";

export function classifySignInFailure(error: unknown): SignInFailure {
  if (error instanceof ApiError && error.status === 401) {
    return "credentials";
  }

  if (error instanceof ApiError && error.status === 429) {
    return "throttled";
  }

  return "unavailable";
}
