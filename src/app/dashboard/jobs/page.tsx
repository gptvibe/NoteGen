const passSteps = ["Preprocess", "Extract", "Prioritize", "Draft", "Verify"];

export default function DashboardJobsPage() {
  return (
    <section className="space-y-6">
      <div className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
        <h1 className="text-3xl font-semibold text-foreground">Jobs</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          Job inspection will expose parsing runs, OCR metrics, and the full
          4-pass note-generation trail through `NoteJob` and `NotePassRun`.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {passSteps.map((step) => (
          <article
            key={step}
            className="card-shadow rounded-[1.5rem] border border-outline bg-surface p-4"
          >
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
              {step}
            </p>
            <p className="mt-3 text-sm leading-6 text-muted">
              Scaffold ready for persisted inputs, outputs, metrics, and failure
              reasons.
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
