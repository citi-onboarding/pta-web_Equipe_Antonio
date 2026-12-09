import { Button } from "@/shared/ui/button";

export function ContactButton({
  role,
  busy,
  disabled = false,
  onClick,
}: {
  role: "MANAGER" | "SELLER";
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="secondary"
      size="sm"
      busy={busy}
      disabled={disabled}
      onClick={onClick}
    >
      {role === "MANAGER" ? "Vendedor já falou" : "Já falei"}
    </Button>
  );
}
