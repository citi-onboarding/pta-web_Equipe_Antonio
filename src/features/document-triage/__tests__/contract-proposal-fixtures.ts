/**
 * Contract-shaped answers of the contract proposal routes (pta-back S3-04,
 * PR #54, `contract-proposals.schemas.ts` at 164af88). All data invented.
 */
import { apiOrigin } from "./triage-fixtures";

export const contractTriageId = "5d2e8f41-7a3c-4b9e-8d16-0c4f2a9b7e31";
export const proposalId = "9a6c3e1f-2b8d-4f70-a5c4-6e1d0b3f8a27";
export const proposeUrl = `${apiOrigin}/api/v1/document-triage/${contractTriageId}/contract-proposal`;
export const proposalUrl = `${apiOrigin}/api/v1/contract-proposals/${proposalId}`;
export const confirmUrl = `${proposalUrl}/confirm`;
export const discardUrl = `${proposalUrl}/discard`;

export const contractTriage = {
  id: contractTriageId,
  fileName: "Contrato CF-2026-090 - Construtora Delta.pdf",
  createdAt: "2026-12-03T14:10:00.000Z",
  status: "classified",
  documentType: "contract",
  reason: "O documento define vigência, aviso prévio e volume mínimo.",
  customer: { code: "C0090", companyName: "Construtora Delta" },
  customerOptions: [],
  observations: [],
  steps: [
    { kind: "read_document", summary: "Li o documento" },
    { kind: "search_customer", summary: "Busquei o CNPJ no cadastro" },
    { kind: "conclude", summary: "Concluí que é um contrato" },
  ],
};

export const evidence = {
  customer: "CONTRATANTE: Construtora Delta Ltda",
  number: "CONTRATO DE FORNECIMENTO Nº CF-2026-090",
  signedOn: "Recife, 5 de março de 2026.",
  startsOn: "A vigência começa na data da assinatura.",
  endsOn: null,
  durationMonths: "O prazo de vigência é de 24 (vinte e quatro) meses.",
  noticeDays: "Aviso prévio de 45 (quarenta e cinco) dias.",
  autoRenewal: "A renovação dependerá de termo aditivo.",
  paymentTermsDays: "Pagamento em 28 (vinte e oito) dias.",
  minimumMonthlyCents: "Volume mínimo mensal de R$ 30.000,00.",
  hasAmendment: null,
};

export const proposal = {
  id: proposalId,
  triageDocumentId: contractTriageId,
  customerCode: "C0090",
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
  evidence,
  status: "pending",
  createdByUserId: "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70",
  decidedByUserId: null,
  decidedAt: null,
  createdAt: "2026-12-08T13:00:00.000Z",
};

/** A proposal with every optional value and excerpt empty. */
export const emptyProposal = {
  ...proposal,
  number: null,
  signedOn: null,
  startsOn: null,
  endsOn: null,
  endsOnCalculated: false,
  noticeDays: null,
  autoRenewal: null,
  paymentTermsDays: null,
  minimumMonthlyCents: null,
  hasAmendment: null,
  evidence: Object.fromEntries(
    Object.keys(evidence).map((key) => [key, null]),
  ) as Record<keyof typeof evidence, null>,
};

export const confirmBody = {
  customerCode: "C0090",
  number: "CF-2026-090",
  startsOn: "2026-03-05",
  endsOn: "2028-03-04",
  noticeDays: 45,
  autoRenewal: false,
  paymentTermsDays: 28,
  minimumMonthlyCents: 3500000,
  hasAmendment: false,
};

export const confirmedContract = {
  contract: {
    number: "CF-2026-090",
    customerCode: "C0090",
    startsOn: "2026-03-05",
    endsOn: "2028-03-04",
    noticeDays: 45,
    noticeDeadline: "2028-01-19",
    autoRenewal: false,
    paymentTermsDays: 28,
    minimumMonthlyCents: 3500000,
    hasAmendment: false,
  },
};

/** An `application/problem+json` body as the API sends it. */
export function problem(status: number, detail: string) {
  return {
    type: "about:blank",
    title: status === 409 ? "Conflict" : "Unprocessable Content",
    status,
    detail,
    instance: "/api/v1/contract-proposals",
  };
}

/** The same confirmation without `noticeDays`, as when the field stays empty. */
export function withoutNotice<T extends { noticeDays?: number }>(
  body: T,
): Omit<T, "noticeDays"> {
  const copy: Partial<T> = { ...body };
  delete copy.noticeDays;
  return copy as Omit<T, "noticeDays">;
}
