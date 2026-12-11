import { z } from "zod";

/**
 * Shapes of the contract proposal routes, mirrored from pta-back S3-04
 * (PR #54, `contract-proposals.schemas.ts` and `contract-proposals.openapi.ts`
 * at 164af88). Only the fields the portal uses are kept. Dates are civil
 * dates (`YYYY-MM-DD`) and money is whole cents.
 */
const civilDate = z.iso.date();
const wholeCount = z.int().nonnegative();
/** A PDF excerpt: untrusted text, shown only as text. */
const excerpt = z.string().nullable();

export const proposalEvidenceSchema = z.object({
  customer: excerpt,
  number: excerpt,
  signedOn: excerpt,
  startsOn: excerpt,
  endsOn: excerpt,
  durationMonths: excerpt,
  noticeDays: excerpt,
  autoRenewal: excerpt,
  paymentTermsDays: excerpt,
  minimumMonthlyCents: excerpt,
  hasAmendment: excerpt,
});

export const contractProposalSchema = z.object({
  id: z.uuid(),
  triageDocumentId: z.uuid(),
  customerCode: z.string(),
  number: z.string().nullable(),
  signedOn: civilDate.nullable(),
  startsOn: civilDate.nullable(),
  endsOn: civilDate.nullable(),
  endsOnCalculated: z.boolean(),
  noticeDays: wholeCount.nullable(),
  autoRenewal: z.boolean().nullable(),
  paymentTermsDays: wholeCount.nullable(),
  minimumMonthlyCents: wholeCount.nullable(),
  hasAmendment: z.boolean().nullable(),
  /** The PDF carried instructions for the reader; they were ignored. */
  maliciousInstruction: z.boolean(),
  evidence: proposalEvidenceSchema,
  status: z.enum(["pending", "confirmed", "discarded"]),
});

export const contractProposalResponseSchema = z.object({
  proposal: contractProposalSchema,
});

export const confirmedContractResponseSchema = z.object({
  contract: z.object({ number: z.string(), customerCode: z.string() }),
});

export type ContractProposal = z.output<typeof contractProposalSchema>;
export type ProposalEvidence = ContractProposal["evidence"];
export type ConfirmedContract = z.output<
  typeof confirmedContractResponseSchema
>["contract"];

/**
 * The final fields the manager confirms. `noticeDays` is left out when the
 * proposal had no notice and the field stayed empty (the API then applies 30).
 */
export type ConfirmContractBody = {
  customerCode: string;
  number: string;
  startsOn: string;
  endsOn: string;
  noticeDays?: number;
  autoRenewal: boolean;
  paymentTermsDays: number;
  minimumMonthlyCents: number;
  hasAmendment: boolean;
};
