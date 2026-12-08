import { Navigate } from "react-router-dom";

import { SignInForm } from "@/features/auth/components/sign-in-form";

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
    <main className="portal-enter portal-backdrop grid min-h-dvh place-items-center px-4 py-8 sm:px-8 sm:py-12">
      <SignInForm {...signIn} />
    </main>
  );
}
