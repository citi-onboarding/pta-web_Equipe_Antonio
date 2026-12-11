import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState } from "react";
import { RouterProvider } from "react-router-dom";

import { createQueryClient } from "@/shared/lib/query/create-query-client";
import { createBrowserApiClient } from "@/shared/lib/api/client";
import { sessionAuthHeaders } from "@/shared/lib/session-token";

import { router } from "./router";
import { PortalClientsContext } from "./session/portal-clients";
import { endRejectedSession } from "./session/end-rejected-session";

export function AppProviders() {
  const [queryClient] = useState(createQueryClient);
  const [portalClients] = useState(() => ({
    publicClient: createBrowserApiClient(),
    protectedClient: createBrowserApiClient({
      getAuthHeaders: sessionAuthHeaders,
      onUnauthorized: (_response, requestAuthorization) =>
        endRejectedSession({
          queryClient,
          navigate: router.navigate,
          requestAuthorization,
        }),
    }),
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <PortalClientsContext.Provider value={portalClients}>
        <RouterProvider router={router} />
        {import.meta.env.DEV ? (
          <ReactQueryDevtools initialIsOpen={false} />
        ) : null}
      </PortalClientsContext.Provider>
    </QueryClientProvider>
  );
}
