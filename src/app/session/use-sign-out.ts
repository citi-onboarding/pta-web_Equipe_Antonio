import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";

import { logout } from "@/features/auth/api/logout";
import { clearSessionToken } from "@/shared/lib/session-token";

import { usePortalClients } from "./portal-clients";

export function useSignOut() {
  const { protectedClient } = usePortalClients();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: () => logout(protectedClient),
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
