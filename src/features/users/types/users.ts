import { z } from "zod";

const userRoleSchema = z.enum(["SELLER", "MANAGER", "FINANCE", "ADMIN"]);

// Zod drops unknown keys, so nothing beyond these four fields reaches the cache.
export const userListSchema = z.object({
  users: z.array(
    z.object({
      id: z.uuid(),
      email: z.string().min(1),
      role: userRoleSchema,
      /** The ERP seller value, which is a person's name. */
      sellerCode: z.string().nullable(),
    }),
  ),
});

export type UserRole = z.infer<typeof userRoleSchema>;
export type UserList = z.infer<typeof userListSchema>;
export type User = UserList["users"][number];
