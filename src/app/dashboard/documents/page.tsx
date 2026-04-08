import Link from "next/link";

import { getAuthSession } from "@/lib/auth/session";
import { ensureWorkspaceForSession } from "@/lib/auth/workspace";
import { db } from "@/lib/db";
import { DocumentUploadForm } from "@/components/document-upload-form";

const documentColumns = [
  "Title",
  "File Type",
  "Parse Mode",
  "OCR Status",
  "Warnings",
];

export default async function DashboardDocumentsPage() {
  const session = await getAuthSession();

  if (!session) {
    return null;
  }

  const { workspace } = await ensureWorkspaceForSession(session);
  const documents = await db.document.findMany({
    where: {
      workspaceId: workspace.id,
    },
    orderBy: {
      createdAt: "desc",
    },
    include: {
      warnings: true,
      ocrRuns: {
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
      },
    },
  });

  return (
    <section className="space-y-6">
      <div className="card-shadow rounded-[1.8rem] border border-outline bg-surface p-6 lg:p-8">
        <h1 className="text-3xl font-semibold text-foreground">Documents</h1>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-muted">
          Upload PDF and DOCX materials, persist originals to object storage, and
          inspect parsing, OCR, source spans, chunks, and warnings before note
          generation.
        </p>

        <div className="mt-6">
          <DocumentUploadForm />
        </div>
      </div>

      <div className="card-shadow overflow-hidden rounded-[1.8rem] border border-outline bg-surface">
        <div className="grid grid-cols-5 gap-4 border-b border-outline px-4 py-3 font-mono text-xs uppercase tracking-[0.18em] text-muted">
          {documentColumns.map((column) => (
            <div key={column}>{column}</div>
          ))}
        </div>
        {documents.length === 0 ? (
          <div className="px-4 py-8 text-sm text-muted">
            No documents yet. Uploading a file creates the original storage object,
            metadata records, and a queued parsing job.
          </div>
        ) : (
          documents.map((document) => {
            const latestOcrRun = document.ocrRuns[0];
            const ocrStatus = latestOcrRun
              ? `${Math.round((latestOcrRun.averageConfidence ?? 0) * 100)}% avg`
              : document.parseMode === "PDF_SCANNED"
                ? "Queued"
                : "Not needed";

            return (
              <Link
                key={document.id}
                href={`/dashboard/documents/${document.id}`}
                className="grid grid-cols-5 gap-4 border-b border-outline/70 px-4 py-4 text-sm text-foreground transition-colors hover:bg-white/70"
              >
                <div>
                  <p className="font-semibold">{document.title}</p>
                  <p className="text-muted">{document.filename}</p>
                </div>
                <div>{document.fileType}</div>
                <div>{document.parseMode ?? document.status}</div>
                <div>{ocrStatus}</div>
                <div>{document.warnings.length}</div>
              </Link>
            );
          })
        )}
      </div>
    </section>
  );
}
