type StatusChipProps = {
  tone: "ok" | "warn" | "bad" | "neutral";
  label: string;
};

const tones = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
  neutral: "bg-surface-alt text-ink",
} as const;

const glyphs = { ok: "✓", warn: "!", bad: "×", neutral: "•" } as const;

export function StatusChip({ tone, label }: StatusChipProps) {
  return (
    <span
      className={`font-display inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${tones[tone]}`}
    >
      <span aria-hidden="true">{glyphs[tone]}</span>
      <span>{label}</span>
    </span>
  );
}
