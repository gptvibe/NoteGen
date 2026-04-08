import { redirect } from "next/navigation";

import { getServerEnv } from "@/lib/env";
import { getAuthSession } from "@/lib/auth/session";

export default async function LoginPage() {
  const session = await getAuthSession();

  if (session) {
    redirect("/dashboard");
  }

  const env = getServerEnv();

  return (
    <main className="paper-grid flex flex-1 items-center justify-center px-4 py-10">
      <section className="card-shadow w-full max-w-md rounded-[2rem] border border-outline bg-surface p-8">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-accent">
          Auth Scaffold
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-foreground">
          Sign in to the NoteGen dashboard
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          This is a local scaffold flow for early app wiring. Replace it with a
          production auth provider when the workspace and billing flows are ready.
        </p>

        <form action="/api/auth/sign-in" method="post" className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-foreground">
              Email
            </span>
            <input
              type="email"
              name="email"
              defaultValue={env.AUTH_SCAFFOLD_EMAIL}
              className="w-full rounded-2xl border border-outline bg-white px-4 py-3 text-sm text-foreground outline-none"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-foreground">
              Password
            </span>
            <input
              type="password"
              name="password"
              defaultValue={env.AUTH_SCAFFOLD_PASSWORD}
              className="w-full rounded-2xl border border-outline bg-white px-4 py-3 text-sm text-foreground outline-none"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white"
          >
            Enter dashboard
          </button>
        </form>
      </section>
    </main>
  );
}
