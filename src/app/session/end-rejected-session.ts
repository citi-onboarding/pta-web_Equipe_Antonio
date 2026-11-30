import type { QueryClient } from "@tanstack/react-query";
import type { NavigateFunction } from "react-router-dom";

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
  queryClient.clear();
  void navigate("/entrar", { replace: true });
}
