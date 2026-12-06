import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { login } from "@/features/auth/api/login";
import type { SignInValues } from "@/features/auth/components/sign-in-form";
import { classifySignInFailure } from "@/features/auth/lib/sign-in-failure";
import type { SignInFailure } from "@/features/auth/lib/sign-in-failure";
import { sessionQueryKey } from "@/features/auth/queries/session-query";
import { forgetRememberedSends } from "@/features/orders/lib/send-memory";
import {
  clearSessionToken,
  writeSessionToken,
} from "@/shared/lib/session-token";

import { landingByRole } from "../navigation";
import { usePortalClients } from "./portal-clients";

const failureMessages = {
  credentials: "E-mail ou senha incorretos",
  throttled: "Muitas tentativas. Tente novamente em alguns minutos.",
  unavailable: "Não foi possível entrar agora. Tente novamente em instantes.",
} satisfies Record<SignInFailure, string>;

export function useSignIn() {
  const { publicClient } = usePortalClients();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mutation = useMutation({
    // In the default "online" mode an offline browser pauses the mutation:
    // the form would hang on "Entrando…" and sign in by itself on reconnect.
    networkMode: "always",
    mutationFn: (values: SignInValues) => login(publicClient, values),
    onSuccess: ({ token, user }) => {
      queryClient.clear();
      // A send followed for an earlier user never carries over to this one.
      forgetRememberedSends();
      writeSessionToken(token);
      queryClient.setQueryData(sessionQueryKey, user);
      navigate(landingByRole[user.role], { replace: true });
    },
    onError: (error) => {
      clearSessionToken();
      forgetRememberedSends();
      queryClient.clear();
      setMessage(failureMessages[classifySignInFailure(error)]);
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  return {
    onSubmit: (values: SignInValues) => {
      if (inFlight.current) {
        return;
      }
      inFlight.current = true;
      setMessage(null);
      mutation.mutate(values);
    },
    pending: mutation.isPending,
    message,
  };
}
