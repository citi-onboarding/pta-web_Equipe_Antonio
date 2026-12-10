import { z } from "zod";

const nonBlankString = z.string().refine((value) => value.trim().length > 0);

const noticeSchema = z.object({
  kind: z.string(),
  title: nonBlankString,
  detail: nonBlankString,
  referenceDate: z.iso.date(),
  link: z.string(),
});

export const noticesResponseSchema = z.object({
  asOf: z.iso.date(),
  notices: z.array(noticeSchema),
});

export type ContractNotice = z.infer<typeof noticeSchema>;
export type NoticesResponse = z.infer<typeof noticesResponseSchema>;
export type ContractNoticesRole = "MANAGER" | "SELLER";
