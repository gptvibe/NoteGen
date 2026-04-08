import Link from "next/link";
import { notFound } from "next/navigation";

import { getAuthSession } from "@/lib/auth/session";
import { ensureWorkspaceForSession } from "@/lib/auth/workspace";
import { getDocumentInspection } from "@/lib/documents/service";

type DocumentInspectionPageProps = {
  params: Promise<{
    documentId: string;
  }>;
};

function formatPercent(value?: number | null) {
  if (value === null || value === undefined) {
    return "N/A";
  }

  return `${Math.round(value * 100)}%`;
}

function toBoundingBox(
  value: unknown,
): { x: number; y: number; width: number; height: number } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;

  if (
    typeof candidate.x === "number" &&
    typeof candidate.y === "number" &&
    typeof candidate.width === "number" &&
    typeof candidate.height === "number"
  ) {
    return {
      x: candidate.x,
      y: candidate.y,
      width: candidate.width,
      height: candidate.height,
    };
  }

  return null;
}

export default async function DocumentInspectionPage(
  props: DocumentInspectionPageProps,
) {
  const session = await getAuthSession();

  if (!session) {
    return null;
  }

  const { workspace } = await ensureWorkspaceForSession(session);
  const { documentId } = await props.params;
  const document = await getDocumentInspection(documentId);

  if (!document || document.workspaceId !== workspace.id) {
    notFound();
  }

  const latestParsingJob = document.parsingJobs[0];
  const latestOcrRun = document.ocrRuns[0];
  const originalAsset = document.assets.find((asset) => asset.kind === "ORIGINAL_UPLOAD");

  return (
    <section className="space-y-6">
      <div className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">
              Developer Parsing Inspector
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground">
              {document.title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {document.filename} • {document.mimeType} • {document.fileType}
            </p>
          </div>
          <Link
            href="/dashboard/documents"
            className="rounded-full border border-outline px-4 py-2 text-sm font-semibold text-foreground"
          >
            Back To Documents
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              Parse Mode
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {document.parseMode ?? "Pending"}
            </p>
          </div>
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              Parse Quality
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {formatPercent(document.parseQualityScore)}
            </p>
          </div>
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              OCR Quality
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {formatPercent(document.ocrQualityScore)}
            </p>
          </div>
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
              Coverage
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {formatPercent(document.coverageScore)}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <h2 className="text-lg font-semibold text-foreground">Metadata</h2>
            <div className="mt-3 space-y-2 text-sm leading-6 text-foreground">
              <p>Status: {document.status}</p>
              <p>Uploaded: {document.createdAt.toISOString()}</p>
              <p>Page count: {document.pageCount}</p>
              <p>Original size: {originalAsset?.byteSize ?? "N/A"} bytes</p>
              <p>Original checksum: {originalAsset?.checksum ?? "N/A"}</p>
              <p>Checksum: {document.sourceFingerprint ?? "N/A"}</p>
              <p>Assets: {document.assets.length}</p>
            </div>
          </div>
          <div className="rounded-3xl border border-outline bg-white/70 p-4">
            <h2 className="text-lg font-semibold text-foreground">Latest Parsing Job</h2>
            <div className="mt-3 space-y-2 text-sm leading-6 text-foreground">
              <p>Status: {latestParsingJob?.status ?? "N/A"}</p>
              <p>Detected mode: {latestParsingJob?.parseMode ?? "N/A"}</p>
              <p>Failure reason: {latestParsingJob?.failureReason ?? "None"}</p>
              <p>
                Metrics:{" "}
                {latestParsingJob?.metrics
                  ? JSON.stringify(latestParsingJob.metrics)
                  : "N/A"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-6">
          <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6">
            <h2 className="text-xl font-semibold text-foreground">Warnings</h2>
            <div className="mt-4 space-y-3">
              {document.warnings.length === 0 ? (
                <p className="text-sm text-muted">No parsing warnings were recorded.</p>
              ) : (
                document.warnings.map((warning) => (
                  <div
                    key={warning.id}
                    className="rounded-2xl border border-outline bg-white/70 p-4 text-sm leading-6 text-foreground"
                  >
                    <p className="font-mono text-xs uppercase tracking-[0.18em] text-warn">
                      {warning.severity} • {warning.code}
                    </p>
                    <p className="mt-2">{warning.message}</p>
                    {warning.pageNumbers.length > 0 ? (
                      <p className="mt-2 text-muted">
                        Pages: {warning.pageNumbers.join(", ")}
                      </p>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6">
            <h2 className="text-xl font-semibold text-foreground">Source Spans</h2>
            <div className="mt-4 max-h-[34rem] space-y-3 overflow-auto pr-2">
              {document.sourceSpans.map((span) => (
                <div
                  key={span.id}
                  className="rounded-2xl border border-outline bg-white/70 p-4 text-sm leading-6 text-foreground"
                >
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
                    {span.kind} • p.{span.pageNumber} • {Math.round(span.confidence * 100)}%
                  </p>
                  <p className="mt-1 text-muted">{span.traceRef}</p>
                  <p className="mt-2">{span.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6">
            <h2 className="text-xl font-semibold text-foreground">Chunks</h2>
            <div className="mt-4 max-h-[22rem] space-y-3 overflow-auto pr-2">
              {document.chunks.map((chunk) => (
                <div
                  key={chunk.id}
                  className="rounded-2xl border border-outline bg-white/70 p-4 text-sm leading-6 text-foreground"
                >
                  <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
                    Chunk {chunk.chunkIndex} • p.{chunk.startPage}-{chunk.endPage}
                  </p>
                  <p className="mt-1 text-muted">{chunk.headingPath.join(" > ")}</p>
                  <p className="mt-2">{chunk.text}</p>
                  <p className="mt-2 text-muted">
                    Source spans: {chunk.sourceSpanIds.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6">
            <h2 className="text-xl font-semibold text-foreground">OCR Summary</h2>
            {latestOcrRun ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-2xl border border-outline bg-white/70 p-4 text-sm leading-6 text-foreground">
                  <p>Engine: {latestOcrRun.engine}</p>
                  <p>
                    Average confidence: {formatPercent(latestOcrRun.averageConfidence)}
                  </p>
                  <p>Quality score: {formatPercent(latestOcrRun.qualityScore)}</p>
                  <p>Pages detected: {latestOcrRun.pagesDetected}</p>
                </div>
                <div className="max-h-[28rem] space-y-3 overflow-auto pr-2">
                  {latestOcrRun.pages.map((page) => (
                    <div
                      key={page.id}
                      className="rounded-2xl border border-outline bg-white/70 p-4 text-sm leading-6 text-foreground"
                    >
                      <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
                        Page {page.pageNumber} • {formatPercent(page.confidence)} OCR confidence
                      </p>
                      <p className="mt-1 text-muted">
                        Quality score: {formatPercent(page.qualityScore)}
                      </p>
                      {page.warningFlags.length > 0 ? (
                        <p className="mt-1 text-muted">
                          Flags: {page.warningFlags.join(", ")}
                        </p>
                      ) : null}
                      <p className="mt-3">{page.cleanText}</p>
                      <div className="mt-3 space-y-2">
                        {page.blocks.map((block) => {
                          const boundingBox = toBoundingBox(block.boundingBox);

                          return (
                          <div
                            key={block.id}
                            className="rounded-2xl border border-outline/80 bg-surface px-3 py-3"
                          >
                            <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
                              {block.blockType} • {formatPercent(block.confidence)}
                            </p>
                            <p className="mt-1">{block.text}</p>
                            {boundingBox ? (
                              <p className="mt-1 text-muted">
                                Box: x {boundingBox.x}, y {boundingBox.y}, w{" "}
                                {boundingBox.width}, h {boundingBox.height}
                              </p>
                            ) : null}
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">
                No OCR run was needed for this document.
              </p>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
