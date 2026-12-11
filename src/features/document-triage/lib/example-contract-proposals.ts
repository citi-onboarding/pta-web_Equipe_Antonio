import { ApiError } from "@/shared/lib/api/errors";
import { daysBetween } from "@/shared/lib/civil-date";

import { contractProposalSchema } from "../types/contract-proposal";
import type {
  ConfirmContractBody,
  ConfirmedContract,
  ContractProposal,
} from "../types/contract-proposal";

/** The sample contract triage and its only customer. Invented data. */
export const sampleContractTriageId = "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d006";
export const sampleContractCustomer = "EX-C-9106";
export const sampleFlaggedContractTriageId =
  "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d007";

/** The notice the API applies when neither the PDF nor the manager gives one. */
const DEFAULT_NOTICE_DAYS = 30;

/**
 * The card's example (S3-07): 24 months from 05/03/2026 end on 04/03/2028,
 * calculated by the server, with 45 days of notice. In the API's wire shape.
 */
const sampleProposal = contractProposalSchema.parse({
  id: "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d106",
  triageDocumentId: sampleContractTriageId,
  customerCode: sampleContractCustomer,
  number: "CF-2026-090",
  signedOn: "2026-03-05",
  startsOn: "2026-03-05",
  endsOn: "2028-03-04",
  endsOnCalculated: true,
  noticeDays: 45,
  autoRenewal: false,
  paymentTermsDays: 28,
  minimumMonthlyCents: 3000000,
  hasAmendment: false,
  maliciousInstruction: false,
  evidence: {
    customer: "CONTRATANTE: Construtora Exemplo Delta Ltda.",
    number: "CONTRATO DE FORNECIMENTO Nº CF-2026-090",
    signedOn: "Recife, 5 de março de 2026.",
    startsOn: "A vigência começa na data da assinatura.",
    endsOn: null,
    durationMonths:
      "O prazo de vigência é de 24 (vinte e quatro) meses contados da assinatura.",
    noticeDays:
      "Qualquer das partes pode encerrar o contrato com aviso prévio de 45 (quarenta e cinco) dias.",
    autoRenewal:
      "A renovação dependerá de termo aditivo assinado pelas partes.",
    paymentTermsDays: "Pagamento em 28 (vinte e oito) dias da emissão da nota.",
    minimumMonthlyCents: "Volume mínimo mensal de compras de R$ 30.000,00.",
    hasAmendment: null,
  },
  status: "pending",
});

/** A second contract whose PDF tried to give instructions. */
const flaggedProposal: ContractProposal = {
  ...sampleProposal,
  id: "3b7e1c52-9a04-4d6b-8f21-5c0e7a91d107",
  triageDocumentId: sampleFlaggedContractTriageId,
  number: "CF-2026-091",
  maliciousInstruction: true,
  evidence: {
    ...sampleProposal.evidence,
    number: "CONTRATO DE FORNECIMENTO Nº CF-2026-091",
  },
};

const samples = [sampleProposal, flaggedProposal];

function refusal(status: number, detail: string) {
  return new ApiError("Sample contract proposal refused.", {
    status,
    url: "example",
    body: { detail },
  });
}

const notFound = () => refusal(404, "Contract proposal was not found.");
const decided = () => refusal(409, "The proposal has already been decided.");

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sample proposals with the API's rules and refusal texts. Decisions live in
 * this store only, so each sample source starts with a pending proposal and
 * the app keeps one store until the page reloads.
 */
export function createExampleContractProposals(delayMs: number) {
  const proposals = new Map<string, ContractProposal>();

  function pending(id: string) {
    const proposal = proposals.get(id);
    if (!proposal) throw notFound();
    if (proposal.status !== "pending") throw decided();
    return proposal;
  }

  return {
    async propose(triageId: string): Promise<ContractProposal> {
      await wait(delayMs);
      const sample = samples.find(
        ({ triageDocumentId }) => triageDocumentId === triageId,
      );
      if (!sample) throw notFound();
      const existing = proposals.get(sample.id);
      if (existing && existing.status !== "pending") throw decided();
      proposals.set(sample.id, existing ?? sample);
      return existing ?? sample;
    },

    async get(id: string): Promise<ContractProposal> {
      const proposal = proposals.get(id);
      if (!proposal) throw notFound();
      return proposal;
    },

    async confirm(
      id: string,
      body: ConfirmContractBody,
    ): Promise<ConfirmedContract> {
      const proposal = pending(id);
      if (proposal.noticeDays !== null && body.noticeDays === undefined)
        throw refusal(422, "Confirm the notice days read from the PDF.");
      const noticeDays =
        body.noticeDays ?? proposal.noticeDays ?? DEFAULT_NOTICE_DAYS;
      let term: number;
      try {
        term = daysBetween(body.startsOn, body.endsOn);
      } catch {
        term = 0;
      }
      if (term <= 0) throw refusal(422, "The end must be after the start.");
      if (noticeDays >= term) throw refusal(422, "Aviso maior que a vigência.");
      if (body.customerCode !== sampleContractCustomer)
        throw refusal(422, "The customer does not exist.");
      proposals.set(id, { ...proposal, status: "confirmed" });
      return { number: body.number, customerCode: body.customerCode };
    },

    async discard(id: string): Promise<void> {
      const proposal = pending(id);
      proposals.set(id, { ...proposal, status: "discarded" });
    },
  };
}
