import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildScaffoldSession,
  decodeAuthSession,
  encodeAuthSession,
  validateScaffoldCredentials,
} from "@/lib/auth/session";

describe("auth scaffold session", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("AUTH_ALLOW_SCAFFOLD_LOGIN", "true");
    vi.stubEnv("AUTH_SCAFFOLD_EMAIL", "demo@notegen.local");
    vi.stubEnv("AUTH_SCAFFOLD_PASSWORD", "notegen-demo");
  });

  it("validates scaffold credentials from the environment", () => {
    expect(
      validateScaffoldCredentials({
        email: "demo@notegen.local",
        password: "notegen-demo",
      }),
    ).toBe(true);
  });

  it("round-trips encoded scaffold sessions", () => {
    const session = buildScaffoldSession();
    const encoded = encodeAuthSession(session);

    expect(decodeAuthSession(encoded)).toEqual(session);
  });
});
