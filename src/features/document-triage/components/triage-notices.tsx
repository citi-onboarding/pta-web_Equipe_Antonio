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
        O resultado é uma sugestão da IA. Nada foi gravado em pedido, contrato
        ou cliente.
      </p>
      {isSample ? (
        <p
          role="note"
          className="border-line rounded-md border border-dashed px-3 py-2 text-sm font-medium"
        >
          Dados de exemplo · os resultados reais entram quando a triagem estiver
          ligada ao servidor
        </p>
      ) : null}
    </>
  );
}
