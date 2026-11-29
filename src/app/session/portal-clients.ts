import { createContext, useContext } from "react";

import type { ApiClient } from "@/shared/lib/api/create-client";

export type PortalClients = {
  publicClient: ApiClient;
  protectedClient: ApiClient;
};

export const PortalClientsContext = createContext<PortalClients | null>(null);

export function usePortalClients() {
  const clients = useContext(PortalClientsContext);
  if (!clients) {
    throw new Error("Portal API clients are missing.");
  }
  return clients;
}
