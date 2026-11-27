import { Link } from "react-router-dom";

import { PageHeading } from "@/shared/ui/page-heading";

export function AccessDeniedPage({ homePath }: { homePath: string }) {
  return (
    <>
      <PageHeading title="Você não tem acesso a esta página" />
      <p className="mt-4 text-zinc-600 dark:text-zinc-400">
        O seu perfil não tem acesso a este endereço.
      </p>
      <Link
        className="mt-8 inline-block font-medium text-blue-700 underline underline-offset-4 dark:text-blue-300"
        to={homePath}
      >
        Ir para a página inicial
      </Link>
    </>
  );
}
