import { useEffect } from "react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";

import { reportError } from "@/shared/lib/report-error";
import { PageHeading } from "@/shared/ui/page-heading";

export function RouteErrorPage() {
  const error = useRouteError();
  const status = isRouteErrorResponse(error) ? `Erro ${error.status}. ` : "";

  useEffect(() => {
    void reportError(error, { boundary: "router" });
  }, [error]);

  return (
    <main className="portal-enter mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-6 py-12 sm:px-8">
      <PageHeading
        title="Não foi possível abrir esta página"
        subtitle={`${status}Tente novamente em instantes.`}
      />
      {/* A full reload starts the portal again; an in-app link would render
          the route that just failed in the same broken state. */}
      <Link
        className="text-azul mt-8 font-medium underline underline-offset-4"
        to="/"
        reloadDocument
      >
        Voltar ao início
      </Link>
    </main>
  );
}
