import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";

import { reportError } from "@/shared/lib/report-error";

export function RouteErrorPage() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? `Erro ${error.status}. ` : "";

  useEffect(() => {
    void reportError(error, { boundary: "router" });
  }, [error]);

  return (
    <main className="portal-enter mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-6 py-12 sm:px-8">
      <h1 className="font-display text-ink text-4xl font-semibold">
        Não foi possível abrir esta página
      </h1>
      <p className="text-ink-muted mt-4">
        {status}Tente novamente em instantes.
      </p>
      {/* A full reload starts the portal again; an in-app link would render
          the route that just failed in the same broken state. */}
      <Link className="text-azul mt-8 font-medium" to="/" reloadDocument>
        Voltar ao início
      </Link>
    </main>
  );
}
