import Link from "next/link";

import { createBillingAdapter } from "@/lib/billing";
import { EXTRA_CREDITS_ADD_ON, PLAN_DEFINITIONS } from "@/lib/billing/plans";
import { demoNoteJobRequest } from "@/lib/notegen/demo-data";
import { runNoteGenerationPipeline } from "@/lib/notegen/pipeline";
import { formatUsd } from "@/lib/utils";

const modeCopy = [
  {
    name: "Cram",
    body: "Last-minute revision. Shortest useful note pack with high-yield facts, formulas, and traps.",
  },
  {
    name: "Standard",
    body: "Daily revision. Balanced notes with exam cues, common mistakes, and practical recall support.",
  },
  {
    name: "Mastery",
    body: "Deep concise revision. Richer explanation and grounded exam nuance without drifting into textbook mode.",
  },
];

const trustPillars = [
  "Every important final claim is citation-backed to source spans.",
  "Unsupported claims are removed in Pass 4 before notes are shown.",
  "Weak OCR, parse gaps, visual dependency, and table loss surface as warnings.",
  "Exam-specific advice is suppressed unless the profile is grounded.",
];

export default function Home() {
  const preview = runNoteGenerationPipeline(demoNoteJobRequest);
  const billingAdapter = createBillingAdapter();

  return (
    <main className="paper-grid flex-1">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-6 py-12 lg:px-10 lg:py-16">
        <div className="card-shadow overflow-hidden rounded-[2rem] border border-outline bg-surface">
          <div className="grid gap-10 px-6 py-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10 lg:py-12">
            <div className="space-y-6">
              <div className="inline-flex rounded-full border border-accent/20 bg-accent-soft px-4 py-2 font-mono text-xs uppercase tracking-[0.24em] text-accent">
                Source-grounded exam notes
              </div>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
                  NoteGen turns course PDFs and DOCX content into exam-ready notes
                  with citations, warnings, and a real verification pass.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-muted">
                  Built for students and teachers who need concise, trustworthy
                  revision notes instead of vague AI summaries. The final notes are
                  always produced from Pass 4 verification, never straight from an
                  unverified draft.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard"
                  className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
                >
                  Open Dashboard
                </Link>
                <a
                  href="#preview"
                  className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
                >
                  See Verified Preview
                </a>
                <Link
                  href="/login"
                  className="rounded-full border border-outline px-5 py-3 text-sm font-semibold text-foreground"
                >
                  Scaffold Sign-In
                </Link>
              </div>
            </div>

            <div className="card-shadow rounded-[1.5rem] border border-outline bg-surface-strong p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground">
                  Pipeline Health
                </h2>
                <span className="rounded-full bg-accent-soft px-3 py-1 font-mono text-xs uppercase tracking-[0.18em] text-accent">
                  {billingAdapter.kind}
                </span>
              </div>
              <div className="space-y-3">
                {preview.inspectablePassRuns.map((pass) => (
                  <div
                    key={pass.passName}
                    className="rounded-2xl border border-outline bg-white/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-mono text-sm uppercase tracking-[0.22em] text-muted">
                        {pass.passName}
                      </h3>
                      <span className="text-sm text-muted">{pass.outputSummary}</span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-foreground">
                      {pass.inputSummary}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <section className="grid gap-6 lg:grid-cols-3">
          {modeCopy.map((mode) => (
            <article
              key={mode.name}
              className="card-shadow rounded-[1.6rem] border border-outline bg-surface p-6"
            >
              <p className="font-mono text-xs uppercase tracking-[0.24em] text-accent">
                {mode.name}
              </p>
              <p className="mt-4 text-base leading-7 text-foreground">{mode.body}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <article className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
            <h2 className="text-2xl font-semibold text-foreground">Trust Layer</h2>
            <div className="mt-6 space-y-3">
              {trustPillars.map((pillar) => (
                <div
                  key={pillar}
                  className="rounded-2xl border border-outline bg-white/70 px-4 py-3 text-sm leading-6 text-foreground"
                >
                  {pillar}
                </div>
              ))}
            </div>
          </article>

          <article
            id="preview"
            className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-foreground">
                  Verified Note Preview
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Demo output from the implemented preprocessing and 4-pass
                  pipeline, including OCR-aware caution handling.
                </p>
              </div>
              <div className="rounded-full bg-warn-soft px-3 py-1 font-mono text-xs uppercase tracking-[0.2em] text-warn">
                {preview.verify.metrics.weakenedClaims} weakened claim
                {preview.verify.metrics.weakenedClaims === 1 ? "" : "s"}
              </div>
            </div>

            <div className="mt-6 space-y-6">
              {preview.verify.notePack.sections.map((section) => (
                <section
                  key={section.key}
                  className="rounded-3xl border border-outline bg-white/70 p-5"
                >
                  <h3 className="text-lg font-semibold text-foreground">
                    {section.title}
                  </h3>
                  <div className="mt-4 space-y-4">
                    {section.items.map((item) => (
                      <article
                        key={item.itemId}
                        className="rounded-2xl border border-outline bg-surface px-4 py-4"
                      >
                        <p className="font-semibold text-foreground">{item.title}</p>
                        <p className="mt-2 text-sm leading-6 text-foreground">
                          {item.claim}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-muted">
                          {item.recallPrompt}
                        </p>
                        <p className="mt-3 font-mono text-xs uppercase tracking-[0.18em] text-accent">
                          {item.citations
                            .map((citation) => `p.${citation.pageNumber}`)
                            .join(" • ")}
                        </p>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-6 rounded-3xl border border-warn/20 bg-warn-soft p-5">
              <h3 className="font-semibold text-foreground">Active warnings</h3>
              <div className="mt-3 space-y-3">
                {preview.verify.notePack.warnings.warnings.map((warning) => (
                  <p
                    key={`${warning.code}-${warning.message}`}
                    className="text-sm leading-6 text-foreground"
                  >
                    <span className="font-mono text-xs uppercase tracking-[0.18em] text-warn">
                      {warning.severity}
                    </span>{" "}
                    {warning.message}
                  </p>
                ))}
              </div>
            </div>
          </article>
        </section>

        <section
          id="pricing"
          className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold text-foreground">
                Simple Pricing, Stable Internals
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                Customers see clear plans. Internally, page-band credits stay
                stable, and self-hosted deployments can disable billing completely.
              </p>
            </div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
              Add-on {formatUsd(EXTRA_CREDITS_ADD_ON.priceCents)} for{" "}
              {EXTRA_CREDITS_ADD_ON.credits} credits
            </p>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-4">
            {PLAN_DEFINITIONS.map((plan) => (
              <article
                key={plan.code}
                className="rounded-3xl border border-outline bg-white/70 p-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-foreground">
                    {plan.name}
                  </h3>
                  <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
                    {plan.code}
                  </span>
                </div>
                <p className="mt-3 text-3xl font-semibold text-foreground">
                  {plan.monthlyPriceCents === 0
                    ? "Free"
                    : `${formatUsd(plan.monthlyPriceCents)}/mo`}
                </p>
                <div className="mt-4 space-y-2 text-sm leading-6 text-foreground">
                  <p>{plan.jobsPerMonth} jobs per month</p>
                  <p>Up to {plan.maxPagesPerJob} pages per job</p>
                  <p>{plan.includedCredits} included credits</p>
                  <p>{plan.batchUpload ? "Batch upload included" : "Single-job flow"}</p>
                  <p>{plan.publishing ? "Publishing tools included" : "Private workspace focus"}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
