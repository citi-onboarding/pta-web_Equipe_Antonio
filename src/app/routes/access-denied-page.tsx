import { Link } from "react-router-dom";

import { PageHeading } from "@/shared/ui/page-heading";

export function AccessDeniedPage({ homePath }: { homePath: string }) {
  return (
    <>
      <PageHeading
        title="Você não tem acesso a esta página"
        subtitle="O seu perfil não tem acesso a este endereço."
      />
      <Link
        className="text-azul mt-8 inline-block font-medium underline underline-offset-4"
        to={homePath}
      >
        Ir para a página inicial
      </Link>
    </>
  );
}
