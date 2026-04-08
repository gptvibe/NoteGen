import Link from "next/link";

import { DASHBOARD_NAV_ITEMS } from "@/lib/shared/contracts";
import type { AuthSession } from "@/lib/shared/schemas/auth";

type DashboardShellProps = {
  children: React.ReactNode;
  session: AuthSession;
};

export function DashboardShell({ children, session }: DashboardShellProps) {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#f8f0df_0%,#f4ead6_100%)]">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl gap-6 px-4 py-4 lg:grid-cols-[280px_1fr] lg:px-6">
        <aside className="card-shadow flex flex-col rounded-[1.75rem] border border-outline bg-surface p-5">
          <Link href="/" className="text-2xl font-semibold text-foreground">
            NoteGen
          </Link>
          <p className="mt-2 text-sm leading-6 text-muted">
            Exam-ready notes with citations, OCR awareness, and verification.
          </p>

          <div className="mt-6 rounded-3xl border border-outline bg-white/70 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
              Auth Scaffold
            </p>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {session.email}
            </p>
            <p className="text-sm text-muted">{session.role} workspace access</p>
            <form action="/api/auth/sign-out" method="post" className="mt-4">
              <button
                type="submit"
                className="rounded-full border border-outline px-4 py-2 text-sm font-semibold text-foreground"
              >
                Sign out
              </button>
            </form>
          </div>

          <nav className="mt-6 space-y-3">
            {DASHBOARD_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block rounded-3xl border border-outline bg-white/70 px-4 py-4 transition-transform hover:-translate-y-0.5"
              >
                <p className="font-semibold text-foreground">{item.label}</p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  {item.description}
                </p>
              </Link>
            ))}
          </nav>
        </aside>

        <div className="space-y-6">{children}</div>
      </div>
    </div>
  );
}
