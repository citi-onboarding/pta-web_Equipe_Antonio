import { useContext, useMemo } from "react";

import {
  createApiNoticesSource,
  createExampleNoticesSource,
} from "@/features/contracts/api/notices-source";
import type { ContractNoticesRole } from "@/features/contracts/types/notices";
import type { NoticesSource } from "@/features/contracts/api/notices-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

export function useNoticesSource(role: ContractNoticesRole): NoticesSource {
  const kind = env.VITE_NOTICES_SOURCE;
  const clients = useContext(PortalClientsContext);

  return useMemo(() => {
    if (kind === "example") return createExampleNoticesSource(role);
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiNoticesSource(clients.protectedClient);
  }, [clients, kind, role]);
}
