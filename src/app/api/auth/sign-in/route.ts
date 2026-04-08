import { NextResponse } from "next/server";

import {
  buildScaffoldSession,
  encodeAuthSession,
  getAuthCookieName,
  validateScaffoldCredentials,
} from "@/lib/auth/session";

export async function POST(request: Request) {
  const formData = await request.formData();
  const payload = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };

  if (!validateScaffoldCredentials(payload)) {
    return NextResponse.redirect(new URL("/login", request.url), 303);
  }

  const response = NextResponse.redirect(new URL("/dashboard", request.url), 303);

  response.cookies.set({
    name: getAuthCookieName(),
    value: encodeAuthSession(buildScaffoldSession()),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  return response;
}
