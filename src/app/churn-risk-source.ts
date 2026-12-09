import { useQueryClient } from "@tanstack/react-query";
import { useContext, useMemo } from "react";

import {
  createApiChurnRiskSource,
  createExampleChurnRiskSource,
} from "@/features/churn-risk/api/churn-risk-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

export function useChurnRiskSource(role: "MANAGER" | "SELLER", userId: string) {
  const clients = useContext(PortalClientsContext);
  const queryClient = useQueryClient();
  const kind = env.VITE_CHURN_RISK_SOURCE;
  return useMemo(() => {
    if (kind === "example") {
      return createExampleChurnRiskSource(role, userId, Date.now, queryClient);
    }
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiChurnRiskSource(clients.protectedClient);
  }, [kind, role, userId, clients, queryClient]);
}
