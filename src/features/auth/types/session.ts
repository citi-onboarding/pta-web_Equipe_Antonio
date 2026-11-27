import { z } from "zod";

export const authRoles = ["SELLER", "MANAGER", "FINANCE", "ADMIN"] as const;

export const sessionUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  role: z.enum(authRoles),
});

export const signInResponseSchema = z.object({
  token: z.string().min(1),
  user: sessionUserSchema,
});

export type SessionUser = z.infer<typeof sessionUserSchema>;
export type SignInResponse = z.infer<typeof signInResponseSchema>;
