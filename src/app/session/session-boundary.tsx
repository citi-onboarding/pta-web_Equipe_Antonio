import { Navigate } from "react-router-dom";

import { AppLayout } from "../layouts/app-layout";
import { SessionLoading } from "./session-loading";
import { usePortalSession } from "./use-portal-session";

export function SessionBoundary() {
  const session = usePortalSession();

  if (session.status === "absent") {
    return <Navigate to="/entrar" replace />;
  }
  if (session.status === "rejected") {
    return null;
  }
  if (session.status === "loading") {
    return <SessionLoading />;
  }
  if (session.status === "unavailable") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-5 py-8">
        <p>Não foi possível conectar ao portal agora.</p>
        <button
          type="button"
          onClick={() => void session.retry()}
          className="rounded-md border border-current px-4 py-2"
        >
          Tentar de novo
        </button>
      </main>
    );
  }
  return <AppLayout user={session.user} />;
}
