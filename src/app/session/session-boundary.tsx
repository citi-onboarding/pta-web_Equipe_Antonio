import { useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";

import { AppLayout } from "../layouts/app-layout";
import { SessionLoading } from "./session-loading";
import { usePortalSession } from "./use-portal-session";
import { useSignOut } from "./use-sign-out";

function SessionUnavailable({ onRetry }: { onRetry: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-5 py-8">
      <div role="alert">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold">
          Não foi possível conectar ao portal agora.
        </h1>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-current px-4 py-2"
      >
        Tentar de novo
      </button>
    </main>
  );
}

export function SessionBoundary() {
  const session = usePortalSession();
  const { signOut, signingOut } = useSignOut();

  if (session.status === "absent") {
    return <Navigate to="/entrar" replace />;
  }
  if (session.status === "rejected") {
    return null;
  }
  if (session.status === "loading" || session.status === "rechecking") {
    return <SessionLoading />;
  }
  if (session.status === "unavailable") {
    return <SessionUnavailable onRetry={() => void session.retry()} />;
  }
  return (
    <AppLayout
      user={session.user}
      onSignOut={signOut}
      signingOut={signingOut}
    />
  );
}
