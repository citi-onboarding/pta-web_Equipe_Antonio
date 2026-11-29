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
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-20">
      <h1 className="text-4xl font-semibold text-zinc-950 dark:text-zinc-50">
        Não foi possível abrir esta página
      </h1>
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        {status}Tente novamente em instantes.
      </p>
      {/* A full reload starts the portal again; an in-app link would render
          the route that just failed in the same broken state. */}
      <Link className="mt-8 font-medium text-blue-600" to="/" reloadDocument>
        Voltar ao início
      </Link>
    </main>
  );
}
