import { useEffect, useRef } from "react";
import { Navigate } from "react-router-dom";

import { readSessionToken } from "@/shared/lib/session-token";

import { AppLayout } from "../layouts/app-layout";
import { listenForSignOut } from "./session-broadcast";
import { usePortalClients } from "./portal-clients";
import { SessionLoading } from "./session-loading";
import { usePortalSession } from "./use-portal-session";
import { useSignOut } from "./use-sign-out";

type SessionUnavailableProps = {
  onRetry: () => void;
  onSignOut: () => void;
  signingOut: boolean;
};

function SessionUnavailable({
  onRetry,
  onSignOut,
  signingOut,
}: SessionUnavailableProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6 py-8">
      <div role="alert">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-xl font-semibold"
        >
          Não foi possível conectar ao portal agora.
        </h1>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-current px-4 py-2"
        >
          Tentar de novo
        </button>
        {/* A shared computer must not keep the session while the API is down. */}
        <button
          type="button"
          aria-disabled={signingOut || undefined}
          onClick={signingOut ? undefined : onSignOut}
          className="rounded-md border border-current px-4 py-2"
        >
          {signingOut ? "Saindo…" : "Sair"}
        </button>
      </div>
    </main>
  );
}

export function SessionBoundary() {
  const session = usePortalSession();
  const { signOut, signingOut } = useSignOut();
  const confirmedUserId = session.status === "ready" ? session.user.id : null;

  // The controls pass their click event; sign-out takes options instead.
  const signOutHere = () => signOut();

  useEffect(() => {
    if (confirmedUserId === null) {
      return undefined;
    }
    return listenForSignOut((userId) => {
      // The tab that signed out hears its own message on this second channel
      // object; it has already discarded its token, so it has nothing to end.
      if (userId === confirmedUserId && readSessionToken() !== null) {
        signOut({ fromOtherTab: true });
      }
    });
  }, [confirmedUserId, signOut]);
  const { protectedClient } = usePortalClients();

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
    return (
      <SessionUnavailable
        onRetry={() => void session.retry()}
        onSignOut={signOutHere}
        signingOut={signingOut}
      />
    );
  }
  return (
    <AppLayout
      user={session.user}
      onSignOut={signOutHere}
      signingOut={signingOut}
      erpSyncClient={protectedClient}
    />
  );
}
