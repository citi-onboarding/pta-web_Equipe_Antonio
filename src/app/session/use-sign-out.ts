import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";

import { logout } from "@/features/auth/api/logout";
import { clearSessionToken } from "@/shared/lib/session-token";

import { usePortalClients } from "./portal-clients";

// The longest Sair waits for the API. On a shared computer the person may walk
// away while "Saindo…" is shown, with the token and the data still in the tab,
// so the request gives up long before the client's 10 s default. A signal, and
// not `timeoutMs`, so a client with a shorter limit keeps it.
const signOutTimeoutMs = 3_000;

export function useSignOut() {
  const { protectedClient } = usePortalClients();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inFlight = useRef(false);
  const mutation = useMutation({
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
    onSettled: () => {
      clearSessionToken();
      queryClient.clear();
      inFlight.current = false;
      void navigate("/entrar", { replace: true });
    },
  });

  return {
    signOut: () => {
      if (inFlight.current) {
        return;
      }
      inFlight.current = true;
      mutation.mutate();
    },
    signingOut: mutation.isPending,
  };
}
