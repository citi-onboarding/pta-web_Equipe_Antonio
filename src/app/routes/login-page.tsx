import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";

import { SignInForm } from "@/features/auth/components/sign-in-form";
import { SignInScene } from "@/features/auth/components/sign-in-scene";
import { Logo } from "@/shared/ui/logo";

import { landingByRole } from "../navigation";
import { SessionLoading } from "../session/session-loading";
import { usePortalSession } from "../session/use-portal-session";
import { useSignIn } from "../session/use-sign-in";

/** The opening lasts this long; keep it in step with the sign-in rules in globals.css. */
const INTRO_MS = 6600;

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function LoginPage() {
  const session = usePortalSession();
  const signIn = useSignIn();
  const [intro, setIntro] = useState<"playing" | "done">(() =>
    prefersReducedMotion() ? "done" : "playing",
  );
  const logoRef = useRef<HTMLDivElement>(null);
  const showing = session.status !== "ready" && session.status !== "loading";

  // Where the logo starts: the middle of the screen, larger than its place.
  useLayoutEffect(() => {
    const logo = logoRef.current;
    if (intro !== "playing" || !logo) return;
    // Measure the logo in its own place, whatever the opening has done to it.
    logo.style.animation = "none";
    const box = logo.getBoundingClientRect();
    logo.style.animation = "";
    if (box.width === 0) return;
    const scale = Math.min(520, window.innerWidth * 0.8) / box.width;
    logo.style.setProperty("--intro-scale", String(scale));
    logo.style.setProperty(
      "--intro-x",
      `${window.innerWidth / 2 - (box.left + box.width / 2)}px`,
    );
    logo.style.setProperty(
      "--intro-y",
      `${window.innerHeight / 2 - (box.top + box.height / 2)}px`,
    );
  }, [intro, showing]);

  useEffect(() => {
    if (intro !== "playing" || !showing) return;
    const timer = window.setTimeout(() => setIntro("done"), INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [intro, showing]);

  if (session.status === "ready") {
    return <Navigate to={landingByRole[session.user.role]} replace />;
  }
  if (session.status === "loading") {
    return <SessionLoading />;
  }
  return (
    <main
      data-theme="dark"
      data-intro={intro}
      className="portal-enter sign-in-page bg-palco text-ink"
    >
      <div ref={logoRef} className="sign-in-logo">
        <Logo variant="no-tagline" halo shine className="h-auto w-full" />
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
      {intro === "playing" && (
        <button
          type="button"
          onClick={() => setIntro("done")}
          className="sign-in-skip ui-interactive text-ink-muted hover:text-ink"
        >
          Pular abertura
        </button>
      )}
    </main>
  );
}
