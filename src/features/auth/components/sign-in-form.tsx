import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, Ref } from "react";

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
  type: "email" | "password";
  autoComplete: string;
  spellCheck?: boolean;
  error?: string;
};

function SignInField({
  ref,
  id,
  label,
  name,
  type,
  autoComplete,
  spellCheck,
  error,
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
      <input
        ref={ref}
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        spellCheck={spellCheck}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="border-line-forte bg-surface text-ink focus:border-azul focus-visible:outline-azul h-12 rounded-md border px-4 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
      />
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

  useEffect(() => {
    if (message) {
      if (passwordRef.current) {
        passwordRef.current.value = "";
      }
      alertRef.current?.focus();
    }
  }, [message]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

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
      className="border-line bg-surface-raised text-ink mx-auto flex w-full max-w-sm flex-col gap-4 rounded-lg border p-6"
    >
      <Logo className="h-auto w-full" />
      <h1 id={headingId} className="font-display text-2xl font-bold">
        Entrar no portal
      </h1>
      <p>Use o e-mail e a senha da DistriLux.</p>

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
        spellCheck={false}
        error={errors.email}
      />
      <SignInField
        ref={passwordRef}
        id={`${id}-password`}
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />

      <button
        type="submit"
        aria-disabled={pending ? true : undefined}
        className="border-azul bg-azul font-display text-on-azul hover:bg-azul-hover h-12 rounded-md border px-4 font-bold"
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
