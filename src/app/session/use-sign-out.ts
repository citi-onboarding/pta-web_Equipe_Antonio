import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { logout } from "@/features/auth/api/logout";
import { sessionQueryKey } from "@/features/auth/queries/session-query";
import type { SessionUser } from "@/features/auth/types/session";
import { forgetRememberedSends } from "@/features/orders/lib/send-memory";
import { clearSessionToken } from "@/shared/lib/session-token";

import { usePortalClients } from "./portal-clients";
import { announceSignOut } from "./session-broadcast";

// The longest Sair waits for the API. On a shared computer the person may walk
// away while "Saindo…" is shown, with the token and the data still in the tab,
// so the request gives up long before the client's 10 s default. A signal, and
// not `timeoutMs`, so a client with a shorter limit keeps it.
const signOutTimeoutMs = 3_000;

type SignOutOptions = {
  // The tab leaves because another tab of the same user signed out: it ends
  // its own session but does not tell the other tabs again.
  fromOtherTab?: boolean;
};

export function useSignOut() {
  const { protectedClient } = usePortalClients();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inFlight = useRef(false);
  const signingOutUserId = useRef<string | undefined>(undefined);
  // The options only steer onSettled; the request is the same either way.
  const mutation = useMutation<void, Error, SignOutOptions>({
    mutationFn: () =>
      logout(protectedClient, {
        signal: AbortSignal.timeout(signOutTimeoutMs),
      }),
    // The default "online" mode pauses the mutation while the browser reports
    // being offline, so the cleanup below would never run. Sign-out must leave
    // the tab even then; the request simply fails and onSettled cleans up.
    networkMode: "always",
    // Whatever the API answers, the tab ends its session. The token goes first:
    // the session query is enabled only while a token exists, so clearing the
    // cache afterwards cannot trigger a new request about the old user.
    onSettled: (_data, _error, options) => {
      clearSessionToken();
      forgetRememberedSends();
      queryClient.clear();
      inFlight.current = false;
      if (signingOutUserId.current && !options.fromOtherTab) {
        announceSignOut(signingOutUserId.current);
      }
      signingOutUserId.current = undefined;
      void navigate("/entrar", { replace: true });
    },
  });

  const { mutate } = mutation;
  const signOut = useCallback(
    (options: SignOutOptions = {}) => {
      if (inFlight.current) {
        return;
      }
      inFlight.current = true;
      signingOutUserId.current =
        queryClient.getQueryData<SessionUser>(sessionQueryKey)?.id;
      mutate(options);
    },
    [mutate, queryClient],
  );

  return {
    signOut,
    signingOut: mutation.isPending,
  };
}
