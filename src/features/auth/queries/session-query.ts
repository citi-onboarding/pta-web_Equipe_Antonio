import { queryOptions } from "@tanstack/react-query";

import type { ApiClient } from "@/shared/lib/api/create-client";
import { ApiError } from "@/shared/lib/api/errors";

import { getSession } from "../api/get-session";

function retryUnlessSessionRejected(failureCount: number, error: Error) {
  const sessionRejected = error instanceof ApiError && error.status === 401;
  return !sessionRejected && failureCount < 1;
}

export const sessionQueryKey = ["auth", "session"] as const;

export function sessionQueryOptions(client: ApiClient) {
  return queryOptions({
    queryKey: sessionQueryKey,
    queryFn: () => getSession(client),
    retry: retryUnlessSessionRejected,
    // Back on the tab after the one-minute stale time, ask again: another tab
    // may have ended this session while its message did not reach this one.
    refetchOnWindowFocus: true,
  });
}
