const overviewCards = [
  {
    label: "Documents",
    value: "0 uploaded",
    description: "PDF and DOCX ingestion will attach parse jobs, OCR runs, and source spans here.",
  },
  {
    label: "Pipeline",
    value: "4 passes",
    description: "Extract, Prioritize, Draft, and Verify stay explicit and inspectable.",
  },
  {
    label: "Billing",
    value: "Adapter-based",
    description: "Hosted Stripe and self-host billing-none share the same usage model.",
  },
];

export default function DashboardOverviewPage() {
  return (
    <div className="space-y-6">
      <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-accent">
          Dashboard
        </p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground">
          NoteGen workspace shell
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          This initial dashboard is the app scaffold for uploads, parsing, OCR,
          note jobs, and workspace controls. It is intentionally lightweight, but
          the information architecture already matches the production shape.
        </p>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {overviewCards.map((card) => (
          <article
            key={card.label}
            className="card-shadow rounded-[1.6rem] border border-outline bg-surface p-5"
          >
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              {card.label}
            </p>
            <p className="mt-3 text-2xl font-semibold text-foreground">
              {card.value}
            </p>
            <p className="mt-3 text-sm leading-6 text-muted">{card.description}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
