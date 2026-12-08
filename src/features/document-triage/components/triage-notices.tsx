/**
 * The notices of every triage screen, in every state (RN-10, RN-19), plus the
 * sample-data one when nothing comes from the API.
 */
export function TriageNotices({ isSample }: { isSample: boolean }) {
  return (
    <>
      <p
        role="note"
        className="border-line bg-surface-alt text-ink rounded-md border px-3 py-2 text-sm font-semibold"
      >
        O resultado é uma sugestão da IA. A triagem, por si só, não grava
        pedido, contrato ou cliente.
      </p>
      {isSample ? (
        <p
          role="note"
          className="border-line rounded-md border border-dashed px-3 py-2 text-sm font-medium"
        >
          Demonstração: o arquivo escolhido não é enviado nem lido; o resultado
          é sempre o mesmo exemplo.
        </p>
      ) : null}
    </>
  );
}
