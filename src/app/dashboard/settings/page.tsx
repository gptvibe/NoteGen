import { createBillingAdapter } from "@/lib/billing";
import { getServerEnv } from "@/lib/env";
import { createNoteModelProvider } from "@/lib/providers";

export default function DashboardSettingsPage() {
  const env = getServerEnv();
  const provider = createNoteModelProvider();
  const billing = createBillingAdapter();

  return (
    <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
      <h1 className="text-3xl font-semibold text-foreground">Settings</h1>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
        Primary user flows should stay simple. Model choice belongs in advanced
        settings, while provider and billing adapters remain environment-driven.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <article className="rounded-3xl border border-outline bg-white/70 p-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
            Provider
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {provider.id}
          </p>
          <p className="mt-1 text-sm text-muted">{provider.model}</p>
        </article>
        <article className="rounded-3xl border border-outline bg-white/70 p-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
            Billing
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {billing.kind}
          </p>
          <p className="mt-1 text-sm text-muted">
            {billing.enabled ? "Hosted billing enabled" : "Self-host friendly mode"}
          </p>
        </article>
        <article className="rounded-3xl border border-outline bg-white/70 p-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
            Worker Concurrency
          </p>
          <p className="mt-3 text-lg font-semibold text-foreground">
            {env.WORKER_CONCURRENCY}
          </p>
          <p className="mt-1 text-sm text-muted">
            Shared for parsing and note-generation worker scaffolds.
          </p>
        </article>
      </div>
    </section>
  );
}
