import { useContext, useMemo } from "react";

import {
  createApiHistoryLoadSource,
  createExampleHistoryLoadSource,
} from "@/features/history-load/api/history-load-source";
import type { HistoryLoadSource } from "@/features/history-load/api/history-load-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleHistoryLoadSource();

/**
 * The history load report's data source, chosen at build time by
 * VITE_HISTORY_LOAD_SOURCE. Real figures go through the protected client;
 * a failure there never falls back to samples.
 */
export function useHistoryLoadSource(): HistoryLoadSource {
  const kind = env.VITE_HISTORY_LOAD_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") return exampleSource;
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiHistoryLoadSource(clients.protectedClient);
  }, [clients, kind]);
}
