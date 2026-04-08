import { z } from "zod";

export const authMembershipRoleSchema = z.enum(["OWNER", "ADMIN", "MEMBER"]);

export const authSessionSchema = z.object({
  userId: z.string().min(1),
  email: z.string().email(),
  workspaceId: z.string().min(1),
  role: authMembershipRoleSchema,
});

export const signInPayloadSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export type AuthSession = z.infer<typeof authSessionSchema>;
export type SignInPayload = z.infer<typeof signInPayloadSchema>;
