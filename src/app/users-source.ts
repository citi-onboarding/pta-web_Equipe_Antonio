import { useContext, useMemo } from "react";

import {
  createApiUsersSource,
  createExampleUsersSource,
} from "@/features/users/api/users-source";
import type { UsersSource } from "@/features/users/api/users-source";
import { env } from "@/shared/lib/env/env";

import { PortalClientsContext } from "./session/portal-clients";

const exampleSource = createExampleUsersSource();

/**
 * The user list's data source, chosen at build time by VITE_USERS_SOURCE.
 * Real accounts go through the protected client; a failure there never falls
 * back to samples.
 */
export function useUsersSource(): UsersSource {
  const kind = env.VITE_USERS_SOURCE;
  const clients = useContext(PortalClientsContext);
  return useMemo(() => {
    if (kind === "example") return exampleSource;
    if (!clients) throw new Error("Portal API clients are missing.");
    return createApiUsersSource(clients.protectedClient);
  }, [clients, kind]);
}
