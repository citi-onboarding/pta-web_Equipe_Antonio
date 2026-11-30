type StatusChipProps = {
  tone: "ok" | "warn" | "bad";
  label: string;
};

const glyphs = { ok: "✓", warn: "!", bad: "×" } as const;

export function StatusChip({ tone, label }: StatusChipProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-current px-2.5 py-1 text-sm font-semibold">
      <span aria-hidden="true">{glyphs[tone]}</span>
      <span>{label}</span>
    </span>
  );
}
