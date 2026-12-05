import type { ReactNode } from "react";

const tones = {
  ok: { classes: "bg-ok-bg text-ok", glyph: "✓" },
  warn: { classes: "bg-warn-bg text-warn", glyph: "!" },
  bad: { classes: "bg-bad-bg text-bad", glyph: "×" },
} as const;

/** A message about the order: its tone is always carried by a glyph and text. */
export function OrderNotice({
  tone,
  role,
  children,
}: {
  tone: keyof typeof tones;
  role: "alert" | "status";
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      className={`flex gap-2 rounded-md p-4 font-semibold tabular-nums ${tones[tone].classes}`}
    >
      <span aria-hidden="true">{tones[tone].glyph}</span>
      <div className="grid min-w-0 gap-2 break-words">{children}</div>
    </div>
  );
}

export function OrderAlert({ children }: { children: string }) {
  return (
    <OrderNotice tone="bad" role="alert">
      <p>{children}</p>
    </OrderNotice>
  );
}
