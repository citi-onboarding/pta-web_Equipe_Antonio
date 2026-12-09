import { Button } from "@/shared/ui/button";

export function ReturnToDraftPanel({
  pending,
  isOwner,
  onReturn,
}: {
  pending: boolean;
  /** False for the current seller of a customer whose order another seller created. */
  isOwner: boolean;
  onReturn: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-ink-muted text-sm">
        {isOwner
          ? "O pedido volta para você ajustar e enviar de novo."
          : "O pedido volta ao rascunho e deixa de contar no limite do cliente. Ele fica só para consulta."}
      </p>
      <Button variant="secondary" disabled={pending} onClick={onReturn}>
        {pending ? "Voltando ao rascunho…" : "Voltar ao rascunho"}
      </Button>
    </div>
  );
}
