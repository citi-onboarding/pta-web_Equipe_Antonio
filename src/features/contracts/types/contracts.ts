import { z } from "zod";

/**
 * Response of `GET /api/v1/contracts` (pta-back S2-15, `contracts.schemas.ts`
 * and `openapi.json` `ContractList` on back develop 8223132, PR #25). The
 * server computes the notice deadline, the situation and the order; the
 * portal only shows them.
 */
const civilDateSchema = z.iso.date();

export const contractSituationSchema = z.enum([
  "on_track",
  "notify_by",
  "notice_overdue",
  "expired",
  "renewed_automatically",
]);

const contractSchema = z.object({
  number: z.string(),
  customer: z.object({
    code: z.string(),
    companyName: z.string(),
  }),
  endsOn: civilDateSchema,
  noticeDeadline: civilDateSchema,
  situation: contractSituationSchema,
  hasAmendment: z.boolean(),
});

export const contractListSchema = z.object({
  asOf: civilDateSchema,
  contracts: z.array(contractSchema),
});

export type ContractSituation = z.infer<typeof contractSituationSchema>;
export type ContractList = z.infer<typeof contractListSchema>;
export type Contract = ContractList["contracts"][number];
