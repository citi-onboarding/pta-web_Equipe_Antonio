import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <main className="portal-enter mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-6 py-12 sm:px-8">
      <p className="text-azul text-sm font-semibold">404</p>
      <h1 className="font-display text-ink mt-3 text-4xl font-semibold">
        Página não encontrada
      </h1>
      <p className="text-ink-muted mt-4">O endereço solicitado não existe.</p>
      <Link
        className="text-azul mt-8 font-medium underline underline-offset-4"
        to="/"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
