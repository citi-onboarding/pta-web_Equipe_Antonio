import { useContext, useMemo } from "react";

import {
  createApiDocumentTriageSource,
  createExampleDocumentTriageSource,
} from "@/features/document-triage/api/document-triage-source";
import type { DocumentTriageSource } from "@/features/document-triage/api/document-triage-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleDocumentTriageSource();

/**
 * Where triages come from, chosen at build time by VITE_TRIAGE_SOURCE. Real
 * documents go through the protected client, which sends the session token; a
 * failure there never falls back to samples.
 */
export function useDocumentTriageSource(): DocumentTriageSource {
  const kind = env.VITE_TRIAGE_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") {
      return exampleSource;
    }
    if (!clients) {
      throw new Error("Portal API clients are missing.");
    }
    return createApiDocumentTriageSource(clients.protectedClient);
  }, [clients, kind]);
}
