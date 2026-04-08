import { createHash } from "node:crypto";

import { DocumentStatus, JobStatus } from "@prisma/client";

import { ensureWorkspaceForSession } from "@/lib/auth/workspace";
import { db } from "@/lib/db";
import { parseDocumentBuffer, derivePageCountFromUpload } from "@/lib/documents/parser";
import { enqueueParsingJob } from "@/lib/jobs/queue";
import type { AuthSession } from "@/lib/shared/schemas/auth";
import {
  buildStorageKey,
  downloadArtifactBuffer,
  uploadBufferArtifact,
  uploadJsonArtifact,
} from "@/lib/storage/s3";

const ALLOWED_MIME_TYPES = {
  PDF: ["application/pdf"],
  DOCX: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
} as const;

function detectFileType(filename: string, mimeType: string) {
  const extension = filename.split(".").at(-1)?.toLowerCase();

  if (
    extension === "pdf" &&
    (ALLOWED_MIME_TYPES.PDF as readonly string[]).includes(mimeType)
  ) {
    return "PDF" as const;
  }

  if (
    extension === "docx" &&
    (ALLOWED_MIME_TYPES.DOCX as readonly string[]).includes(mimeType)
  ) {
    return "DOCX" as const;
  }

  if (extension === "pdf") {
    return "PDF" as const;
  }

  if (extension === "docx") {
    return "DOCX" as const;
  }

  throw new Error("Only PDF and DOCX uploads are supported.");
}

function sha256(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function countRelatedPages(pageNumbers: number[]) {
  return pageNumbers.length > 0 ? pageNumbers : [];
}

export async function createUploadedDocument(args: {
  session: AuthSession;
  filename: string;
  mimeType: string;
  bytes: Buffer;
  title?: string;
}) {
  const { workspace, user } = await ensureWorkspaceForSession(args.session);
  const fileType = detectFileType(args.filename, args.mimeType);
  const checksum = sha256(args.bytes);
  const pageCount = await derivePageCountFromUpload({
    fileType,
    buffer: args.bytes,
  });
  const title =
    args.title?.trim() ||
    args.filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  const document = await db.document.create({
    data: {
      workspaceId: workspace.id,
      uploadedById: user.id,
      title,
      filename: args.filename,
      mimeType: args.mimeType,
      fileType,
      pageCount,
      status: DocumentStatus.UPLOADED,
      sourceFingerprint: checksum,
    },
  });
  const storageKey = buildStorageKey(
    "workspaces",
    workspace.id,
    "documents",
    document.id,
    "original",
    args.filename,
  );

  await uploadBufferArtifact({
    storageKey,
    body: args.bytes,
    contentType: args.mimeType,
  });

  await db.documentAsset.create({
    data: {
      documentId: document.id,
      kind: "ORIGINAL_UPLOAD",
      storageKey,
      contentType: args.mimeType,
      byteSize: args.bytes.byteLength,
      checksum,
    },
  });

  const parsingJob = await db.parsingJob.create({
    data: {
      documentId: document.id,
      status: JobStatus.QUEUED,
      parseMode: null,
      metrics: {
        uploadedAt: new Date().toISOString(),
        filename: args.filename,
        mimeType: args.mimeType,
        byteSize: args.bytes.byteLength,
        checksum,
        pageCount,
      },
    },
  });

  await enqueueParsingJob({
    parsingJobId: parsingJob.id,
    documentId: document.id,
  });

  return {
    documentId: document.id,
    parsingJobId: parsingJob.id,
    pageCount,
  };
}

async function loadOriginalDocumentBytes(documentId: string) {
  const asset = await db.documentAsset.findFirst({
    where: {
      documentId,
      kind: "ORIGINAL_UPLOAD",
    },
  });

  if (!asset) {
    throw new Error(`Original upload asset for document ${documentId} was not found.`);
  }

  return {
    asset,
    bytes: await downloadArtifactBuffer(asset.storageKey),
  };
}

async function clearParsingArtifacts(documentId: string, parsingJobId: string) {
  await db.$transaction([
    db.warning.deleteMany({
      where: {
        OR: [{ documentId }, { parsingJobId }],
      },
    }),
    db.documentChunk.deleteMany({
      where: { documentId },
    }),
    db.sourceSpan.deleteMany({
      where: { documentId },
    }),
    db.oCRBlock.deleteMany({
      where: {
        ocrPage: {
          documentId,
        },
      },
    }),
    db.oCRPage.deleteMany({
      where: { documentId },
    }),
    db.oCRRun.deleteMany({
      where: { documentId },
    }),
  ]);
}

export async function processParsingJob(parsingJobId: string) {
  const parsingJob = await db.parsingJob.findUnique({
    where: { id: parsingJobId },
    include: {
      document: true,
    },
  });

  if (!parsingJob) {
    throw new Error(`ParsingJob ${parsingJobId} was not found.`);
  }

  await db.parsingJob.update({
    where: { id: parsingJobId },
    data: {
      status: JobStatus.RUNNING,
    },
  });
  await db.document.update({
    where: {
      id: parsingJob.documentId,
    },
    data: {
      status: DocumentStatus.PARSING,
    },
  });

  try {
    await clearParsingArtifacts(parsingJob.documentId, parsingJob.id);

    const { asset, bytes } = await loadOriginalDocumentBytes(parsingJob.documentId);
    const result = await parseDocumentBuffer({
      fileType: parsingJob.document.fileType,
      buffer: bytes,
      filename: parsingJob.document.title,
      namespace: parsingJob.documentId,
    });

    const derivedMarkdownKey = buildStorageKey(
      "workspaces",
      parsingJob.document.workspaceId,
      "documents",
      parsingJob.documentId,
      "derived",
      "parsed.md",
    );
    await uploadBufferArtifact({
      storageKey: derivedMarkdownKey,
      body: Buffer.from(result.derivedMarkdown, "utf8"),
      contentType: "text/markdown",
    });
    await db.documentAsset.create({
      data: {
        documentId: parsingJob.documentId,
        kind: "DERIVED_MARKDOWN",
        storageKey: derivedMarkdownKey,
        contentType: "text/markdown",
        byteSize: Buffer.byteLength(result.derivedMarkdown, "utf8"),
        checksum: sha256(Buffer.from(result.derivedMarkdown, "utf8")),
      },
    });

    let ocrRunId: string | undefined;

    if (result.ocrRun) {
      const rawOcrStorageKey = buildStorageKey(
        "workspaces",
        parsingJob.document.workspaceId,
        "documents",
        parsingJob.documentId,
        "ocr",
        "raw-output.json",
      );

      await uploadJsonArtifact(rawOcrStorageKey, {
        sourceFingerprint: result.sourceFingerprint,
        pages: result.ocrRun.pages,
      });

      await db.oCRRun.create({
        data: {
          id: result.ocrRun.id,
          documentId: parsingJob.documentId,
          parsingJobId: parsingJob.id,
          status: JobStatus.SUCCEEDED,
          engine: result.ocrRun.engine,
          averageConfidence: result.ocrRun.averageConfidence,
          qualityScore: result.ocrRun.qualityScore,
          pagesDetected: result.ocrRun.pages.length,
          metadata: {
            ...result.ocrRun.metadata,
            rawOutputStorageKey: rawOcrStorageKey,
          },
        },
      });
      ocrRunId = result.ocrRun.id;

      if (result.ocrRun.pages.length > 0) {
        await db.oCRPage.createMany({
          data: result.ocrRun.pages.map((page) => ({
            id: page.id,
            ocrRunId: result.ocrRun!.id,
            documentId: parsingJob.documentId,
            pageNumber: page.pageNumber,
            confidence: page.confidence,
            rawText: page.rawText,
            cleanText: page.cleanText,
            text: page.text,
            qualityScore: page.qualityScore,
            warningFlags: page.warningFlags,
          })),
        });

        const blocks = result.ocrRun.pages.flatMap((page) =>
          page.blocks.map((block) => ({
            id: block.id,
            ocrPageId: page.id,
            pageNumber: block.pageNumber,
            blockType: block.blockType,
            rawText: block.rawText,
            text: block.text,
            confidence: block.confidence,
            boundingBox: block.boundingBox ?? undefined,
          })),
        );

        if (blocks.length > 0) {
          await db.oCRBlock.createMany({
            data: blocks,
          });
        }
      }
    }

    if (result.sourceSpans.length > 0) {
      await db.sourceSpan.createMany({
        data: result.sourceSpans.map((span) => ({
          id: span.id,
          traceRef: span.traceRef,
          documentId: parsingJob.documentId,
          ocrPageId: span.ocrPageId,
          ocrBlockId: span.ocrBlockId,
          pageNumber: span.pageNumber,
          startOffset: span.startOffset,
          endOffset: span.endOffset,
          text: span.text,
          confidence: span.confidence,
          kind: span.kind,
          visualRisk: span.visualRisk,
        })),
      });
    }

    if (result.chunks.length > 0) {
      await db.documentChunk.createMany({
        data: result.chunks.map((chunk) => ({
          id: chunk.id,
          documentId: parsingJob.documentId,
          chunkIndex: chunk.chunkIndex,
          headingPath: chunk.headingPath,
          text: chunk.text,
          startPage: chunk.startPage,
          endPage: chunk.endPage,
          confidence: chunk.confidence,
          parseQualityScore: chunk.parseQualityScore,
          coverageScore: chunk.coverageScore,
          sourceSpanIds: chunk.sourceSpanIds,
          tags: chunk.tags,
        })),
      });
    }

    if (result.warnings.length > 0) {
      await db.warning.createMany({
        data: result.warnings.map((warning) => ({
          code: warning.code,
          severity: warning.severity,
          message: warning.message,
          pageNumbers: countRelatedPages(warning.pageNumbers),
          relatedSpanIds: warning.relatedSpanIds,
          documentId: parsingJob.documentId,
          parsingJobId: parsingJob.id,
          ocrRunId,
        })),
      });
    }

    await db.document.update({
      where: {
        id: parsingJob.documentId,
      },
      data: {
        status: DocumentStatus.READY,
        parseMode: result.parseMode,
        pageCount: result.pageCount,
        parseConfidence: result.parseConfidence,
        parseQualityScore: result.parseQualityScore,
        ocrQualityScore: result.ocrRun?.qualityScore ?? null,
        coverageScore: result.coverageScore,
        derivedMarkdown: result.derivedMarkdown,
        sourceFingerprint: result.sourceFingerprint,
      },
    });

    await db.parsingJob.update({
      where: {
        id: parsingJob.id,
      },
      data: {
        status: JobStatus.SUCCEEDED,
        parseMode: result.parseMode,
        metrics: {
          ...result.metrics,
          parseQualityScore: result.parseQualityScore,
          coverageScore: result.coverageScore,
          ocrQualityScore: result.ocrRun?.qualityScore ?? null,
          warningCount: result.warnings.length,
          originalStorageKey: asset.storageKey,
          derivedMarkdownStorageKey: derivedMarkdownKey,
        },
      },
    });

    return result;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Document parsing failed.";

    await db.parsingJob.update({
      where: { id: parsingJob.id },
      data: {
        status: JobStatus.FAILED,
        failureReason: message,
      },
    });
    await db.document.update({
      where: { id: parsingJob.documentId },
      data: {
        status: DocumentStatus.FAILED,
      },
    });

    throw error;
  }
}

export async function getDocumentInspection(documentId: string) {
  return db.document.findUnique({
    where: {
      id: documentId,
    },
    include: {
      assets: {
        orderBy: {
          createdAt: "desc",
        },
      },
      parsingJobs: {
        orderBy: {
          createdAt: "desc",
        },
      },
      warnings: {
        orderBy: {
          createdAt: "asc",
        },
      },
      ocrRuns: {
        orderBy: {
          createdAt: "desc",
        },
        include: {
          pages: {
            orderBy: {
              pageNumber: "asc",
            },
            include: {
              blocks: {
                orderBy: {
                  createdAt: "asc",
                },
              },
            },
          },
        },
      },
      sourceSpans: {
        orderBy: [{ pageNumber: "asc" }, { startOffset: "asc" }],
      },
      chunks: {
        orderBy: {
          chunkIndex: "asc",
        },
      },
    },
  });
}
