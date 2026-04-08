import { cookies } from "next/headers";

import { getServerEnv } from "@/lib/env";
import { AUTH_SESSION_COOKIE_DEFAULT } from "@/lib/shared/contracts";
import {
  authSessionSchema,
  signInPayloadSchema,
  type AuthSession,
  type SignInPayload,
} from "@/lib/shared/schemas/auth";

export function getAuthCookieName() {
  return getServerEnv().AUTH_SESSION_COOKIE_NAME || AUTH_SESSION_COOKIE_DEFAULT;
}

export function validateScaffoldCredentials(input: SignInPayload) {
  const payload = signInPayloadSchema.parse(input);
  const env = getServerEnv();

  return (
    env.AUTH_ALLOW_SCAFFOLD_LOGIN &&
    payload.email === env.AUTH_SCAFFOLD_EMAIL &&
    payload.password === env.AUTH_SCAFFOLD_PASSWORD
  );
}

export function buildScaffoldSession(): AuthSession {
  return authSessionSchema.parse({
    userId: "scaffold-user",
    email: getServerEnv().AUTH_SCAFFOLD_EMAIL,
    workspaceId: "scaffold-workspace",
    role: "OWNER",
  });
}

export function encodeAuthSession(session: AuthSession) {
  return Buffer.from(JSON.stringify(authSessionSchema.parse(session))).toString(
    "base64url",
  );
}

export function decodeAuthSession(value?: string | null) {
  if (!value) {
    return null;
  }

  try {
    return authSessionSchema.parse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8")),
    );
  } catch {
    return null;
  }
}

export async function getAuthSession() {
  const cookieStore = await cookies();
  return decodeAuthSession(cookieStore.get(getAuthCookieName())?.value);
}
