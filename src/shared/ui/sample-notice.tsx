import type { ReactNode } from "react";

/** Says that what is on screen is not real data. */
export function SampleNotice({ children }: { children: ReactNode }) {
  return (
    <p
      role="note"
      className="border-line-forte text-ink rounded-md border border-dashed px-3 py-2 text-sm leading-5.25 font-semibold"
    >
      {children}
    </p>
  );
}
