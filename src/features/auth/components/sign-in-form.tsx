import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, ReactNode, Ref } from "react";

import { Logo } from "@/shared/ui/logo";

import { signInFormSchema } from "../types/session";

export type SignInValues = { email: string; password: string };

export type SignInFormProps = {
  onSubmit: (values: SignInValues) => void;
  pending?: boolean;
  message?: string | null;
};

type FieldErrors = Partial<Record<keyof SignInValues, string>>;

type SignInFieldProps = {
  ref: Ref<HTMLInputElement>;
  id: string;
  label: string;
  name: keyof SignInValues;
  type: "email" | "password" | "text";
  autoComplete: string;
  error?: string;
  /** A control drawn inside the field, after it in the keyboard order. */
  trailing?: ReactNode;
};

function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {crossed ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

function SignInField({
  ref,
  id,
  label,
  name,
  type,
  autoComplete,
  error,
  trailing,
}: SignInFieldProps) {
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="font-display text-ink-muted text-sm font-semibold"
      >
        {label}
      </label>
      <div className="relative flex">
        <input
          ref={ref}
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          // Credentials never go to a spelling service or a keyboard
          // dictionary, and are never capitalized, even with the password shown.
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`border-line-forte bg-surface text-ink focus:border-azul h-12 w-full min-w-0 rounded-md border ${trailing ? "pr-12 pl-4" : "px-4"}`}
        />
        {trailing}
      </div>
      {error ? (
        <p id={errorId} className="text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SignInForm({
  onSubmit,
  pending = false,
  message = null,
}: SignInFormProps) {
  const id = useId();
  const headingId = `${id}-heading`;
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);

  // A failed attempt keeps what was typed; only the person erases it.
  useEffect(() => {
    if (message) {
      alertRef.current?.focus();
    }
  }, [message]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Every attempt masks the password again, so a failure never leaves it on screen.
    setShowPassword(false);

    const data = new FormData(event.currentTarget);
    const result = signInFormSchema.safeParse({
      email: data.get("email") ?? "",
      password: data.get("password") ?? "",
    });

    if (!result.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof SignInValues;
        nextErrors[field] ??= issue.message;
      }
      setErrors(nextErrors);
      (nextErrors.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    setErrors({});
    onSubmit(result.data);
  }

  return (
    <form
      aria-labelledby={headingId}
      noValidate
      onSubmit={handleSubmit}
      className="border-line bg-surface text-ink mx-auto flex w-full max-w-md flex-col gap-4 rounded-lg border p-6 sm:p-8"
    >
      <Logo className="mx-auto mb-2 h-auto w-full max-w-2xs" />
      <div className="border-line grid gap-2 border-b pb-4">
        <h1
          id={headingId}
          className="font-display text-3xl font-extrabold sm:text-4xl"
        >
          Entrar no portal
        </h1>
        <p className="text-ink-muted">Use o e-mail e a senha da DistriLux.</p>
      </div>

      {message ? (
        <p
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          className="bg-bad-bg text-bad flex items-start gap-2 rounded-md p-3"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 7v6M12 17h.01" />
          </svg>
          {message}
        </p>
      ) : null}

      <SignInField
        ref={emailRef}
        id={`${id}-email`}
        label="E-mail"
        name="email"
        type="email"
        autoComplete="username"
        error={errors.email}
      />
      <SignInField
        ref={passwordRef}
        id={`${id}-password`}
        label="Senha"
        name="password"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        error={errors.password}
        trailing={
          <button
            type="button"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
            aria-controls={`${id}-password`}
            onClick={() => setShowPassword((shown) => !shown)}
            className="ui-interactive text-ink-muted hover:text-ink hover:bg-surface-alt absolute inset-y-1 right-1 inline-flex w-11 items-center justify-center rounded-md"
          >
            <EyeIcon crossed={showPassword} />
          </button>
        }
      />

      <button
        type="submit"
        aria-disabled={pending || undefined}
        aria-busy={pending || undefined}
        className="ui-interactive border-azul bg-azul font-display text-on-azul hover:bg-azul-hover mt-2 flex h-12 items-center justify-center gap-2 rounded-md border px-4 font-bold"
      >
        {pending ? (
          <>
            <span aria-hidden="true" className="ui-pending-indicator" />
            Entrando…
          </>
        ) : (
          "Entrar"
        )}
      </button>
    </form>
  );
}
