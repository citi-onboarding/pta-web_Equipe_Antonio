import { useEffect } from "react";

type ToastProps = {
  /** Text announced to the user; `null` hides the toast. */
  message: string | null;
  /** Called once `durationMs` elapses. */
  onDismiss?: () => void;
  /** How long the toast stays visible in milliseconds. */
  durationMs?: number;
};

/** Brief confirmation banner announced politely without stealing focus. */
export function Toast({
  message,
  onDismiss,
  durationMs = 4_000,
}: ToastProps) {
  useEffect(() => {
    if (!message || !onDismiss) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, durationMs]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="ui-toast bg-ink text-surface border-line-forte shadow-card rounded-md border px-4 py-3 text-sm font-semibold"
    >
      {message}
    </div>
  );
}
