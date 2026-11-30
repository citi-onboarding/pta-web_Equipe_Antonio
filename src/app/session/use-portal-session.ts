import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import {
  sessionQueryKey,
  sessionQueryOptions,
} from "@/features/auth/queries/session-query";
import { ApiError } from "@/shared/lib/api/errors";
import { readSessionToken } from "@/shared/lib/session-token";

import { usePortalClients } from "./portal-clients";
import { endRejectedSession } from "./end-rejected-session";

export function usePortalSession() {
  const token = readSessionToken();
  const { protectedClient } = usePortalClients();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const session = useQuery({
    ...sessionQueryOptions(protectedClient),
    enabled: token !== null,
  });
  const rejected =
    session.isError &&
    session.error instanceof ApiError &&
    session.error.status === 401;

  useEffect(() => {
    if (rejected) {
      endRejectedSession({ queryClient, navigate });
    }
  }, [navigate, queryClient, rejected]);

  // A disabled observer can recreate its empty entry after global cleanup.
  // Without a token it must leave no session query behind on the public page.
  useEffect(() => {
    if (token === null) {
      queryClient.removeQueries({ queryKey: sessionQueryKey, exact: true });
    }
  });

  if (!token) {
    return { status: "absent" as const };
  }
  if (rejected) {
    return { status: "rejected" as const };
  }
  if (session.data !== undefined) {
    return { status: "ready" as const, user: session.data };
  }
  // A query without data goes back to "pending" on every refetch, so only a
  // query that has never answered is still waiting for its first confirmation.
  if (!session.isFetched) {
    return { status: "loading" as const };
  }
  if (session.isFetching) {
    return { status: "rechecking" as const };
  }
  return { status: "unavailable" as const, retry: session.refetch };
}
