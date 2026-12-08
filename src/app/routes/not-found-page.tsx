import { Link } from "react-router-dom";

import { PageHeading } from "@/shared/ui/page-heading";

export function NotFoundPage() {
  return (
    <main className="portal-enter mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-6 py-12 sm:px-8">
      <PageHeading
        eyebrow="Erro 404"
        title="Página não encontrada"
        subtitle="O endereço solicitado não existe."
      />
      <Link
        className="text-azul mt-8 font-medium underline underline-offset-4"
        to="/"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
