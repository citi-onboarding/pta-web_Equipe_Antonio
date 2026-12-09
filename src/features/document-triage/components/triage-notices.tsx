import { SampleNotice } from "@/shared/ui/sample-notice";

/**
 * The notices of every triage screen, in every state (RN-10, RN-19), plus the
 * sample-data one when nothing comes from the API.
 */
export function TriageNotices({ isSample }: { isSample: boolean }) {
  return (
    <>
      <p
        role="note"
        className="notice-bar text-ink text-sm leading-5.25 font-bold"
      >
        O resultado é uma sugestão da IA. A triagem, por si só, não grava
        pedido, contrato ou cliente.
      </p>
      {isSample ? (
        <SampleNotice>
          Demonstração: o arquivo escolhido não é enviado nem lido; o resultado
          é sempre o mesmo exemplo.
        </SampleNotice>
      ) : null}
    </>
  );
}
