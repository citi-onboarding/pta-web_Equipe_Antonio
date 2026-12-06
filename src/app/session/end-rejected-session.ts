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
}: {
  queryClient: QueryClient;
  navigate: NavigateFunction;
}) {
  if (readSessionToken() === null) return;
  clearSessionToken();
  forgetRememberedSends();
  queryClient.clear();
  void navigate("/entrar", { replace: true });
}
