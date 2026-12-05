import { useContext, useMemo } from "react";

import {
  createApiContractsSource,
  createExampleContractsSource,
} from "@/features/contracts/api/contracts-source";
import type { ContractsSource } from "@/features/contracts/api/contracts-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleContractsSource();

/**
 * The contracts source, chosen at build time by VITE_CONTRACTS_SOURCE. Real
 * contracts go through the protected client, which sends the session token;
 * a failure there never falls back to samples.
 */
export function useContractsSource(): ContractsSource {
  const kind = env.VITE_CONTRACTS_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") {
      return exampleSource;
    }
    if (!clients) {
      throw new Error("Portal API clients are missing.");
    }
    return createApiContractsSource(clients.protectedClient);
  }, [clients, kind]);
}
