import { Button } from "@/shared/ui/button";

export function ContactButton({
  busy,
  onClick,
}: {
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <Button variant="secondary" size="sm" busy={busy} onClick={onClick}>
      Marcar contato feito
    </Button>
  );
}
