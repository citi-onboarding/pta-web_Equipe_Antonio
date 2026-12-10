import { Navigate } from "react-router-dom";

import { SignInForm } from "@/features/auth/components/sign-in-form";
import { SignInScene } from "@/features/auth/components/sign-in-scene";
import { Logo } from "@/shared/ui/logo";

import { landingByRole } from "../navigation";
import { SessionLoading } from "../session/session-loading";
import { usePortalSession } from "../session/use-portal-session";
import { useSignIn } from "../session/use-sign-in";

export function LoginPage() {
  const session = usePortalSession();
  const signIn = useSignIn();

  if (session.status === "ready") {
    return <Navigate to={landingByRole[session.user.role]} replace />;
  }
  if (session.status === "loading") {
    return <SessionLoading />;
  }
  return (
    <main
      data-theme="dark"
      className="portal-enter sign-in-page bg-palco text-ink"
    >
      <div className="sign-in-logo">
        <Logo variant="no-tagline" halo className="h-auto w-full" />
      </div>
      <div className="sign-in-headline">
        <h1 className="font-display font-extrabold">
          Pedidos, crédito e carteira no mesmo lugar.
        </h1>
        <p className="text-ink-muted">
          Materiais elétricos com entrega no Nordeste.
        </p>
      </div>
      <SignInForm {...signIn} />
      <SignInScene />
    </main>
  );
}
