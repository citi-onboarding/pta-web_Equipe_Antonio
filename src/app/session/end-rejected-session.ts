import type { QueryClient } from "@tanstack/react-query";
import type { NavigateFunction } from "react-router-dom";

import { forgetRememberedSends } from "@/features/orders/lib/send-memory";
import {
  clearSessionToken,
  readSessionToken,
} from "@/shared/lib/session-token";

export function endRejectedSession({
  queryClient,
  navigate,
  requestAuthorization,
}: {
  queryClient: QueryClient;
  navigate: NavigateFunction;
  requestAuthorization?: string | null;
}) {
  const token = readSessionToken();
  if (token === null) return;
  if (
    requestAuthorization !== undefined &&
    requestAuthorization !== `Bearer ${token}`
  )
    return;
  clearSessionToken();
  forgetRememberedSends();
  queryClient.clear();
  void navigate("/entrar", { replace: true });
}
