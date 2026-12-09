import { Button } from "@/shared/ui/button";

export function ReturnToDraftPanel({
  pending,
  onReturn,
}: {
  pending: boolean;
  onReturn: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-ink-muted text-sm">
        O pedido volta para você ajustar e enviar de novo.
      </p>
      <Button variant="secondary" disabled={pending} onClick={onReturn}>
        {pending ? "Voltando ao rascunho…" : "Voltar ao rascunho"}
      </Button>
    </div>
  );
}
