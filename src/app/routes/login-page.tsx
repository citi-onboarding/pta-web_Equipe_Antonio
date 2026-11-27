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
  return <SignInForm {...signIn} />;
}
