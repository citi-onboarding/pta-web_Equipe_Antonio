type StatusChipProps = {
  tone: "ok" | "warn" | "bad";
  label: string;
};

export function StatusChip({ label }: StatusChipProps) {
  return <span>{label}</span>;
}
