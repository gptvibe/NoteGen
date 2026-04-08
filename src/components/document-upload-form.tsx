"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function DocumentUploadForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className="rounded-[1.8rem] border border-outline bg-white/70 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setMessage(null);
        const formData = new FormData(event.currentTarget);

        startTransition(async () => {
          const response = await fetch("/api/documents/upload", {
            method: "POST",
            body: formData,
          });
          const payload = (await response.json()) as {
            error?: string;
            documentId?: string;
            parsingJobId?: string;
          };

          if (!response.ok) {
            setError(payload.error ?? "Upload failed.");
            return;
          }

          setMessage(
            `Upload accepted. Parsing job ${payload.parsingJobId} is now queued.`,
          );
          event.currentTarget.reset();

          if (payload.documentId) {
            router.push(`/dashboard/documents/${payload.documentId}`);
            router.refresh();
          }
        });
      }}
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <div>
            <label className="text-sm font-semibold text-foreground" htmlFor="title">
              Optional title override
            </label>
            <input
              id="title"
              name="title"
              type="text"
              className="mt-2 w-full rounded-2xl border border-outline bg-surface px-4 py-3 text-sm text-foreground outline-none"
              placeholder="Leave blank to use the filename"
            />
          </div>
          <div>
            <label className="text-sm font-semibold text-foreground" htmlFor="file">
              PDF or DOCX file
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              required
              className="mt-2 block w-full rounded-2xl border border-outline bg-surface px-4 py-3 text-sm text-foreground"
            />
          </div>
          <p className="text-sm leading-6 text-muted">
            Originals are stored in S3-compatible object storage. Uploading creates a
            `Document`, `DocumentAsset`, and queued `ParsingJob`.
          </p>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-accent px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Uploading..." : "Upload Document"}
        </button>
      </div>

      {message ? (
        <p className="mt-4 text-sm leading-6 text-accent">{message}</p>
      ) : null}
      {error ? <p className="mt-4 text-sm leading-6 text-warn">{error}</p> : null}
    </form>
  );
}
