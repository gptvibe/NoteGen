import { readFile } from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { derivePageCountFromUpload, parseDocumentBuffer } from "@/lib/documents/parser";

const fixturePath = (...segments: string[]) =>
  path.resolve(process.cwd(), "tests", "fixtures", "documents", ...segments);

describe("document parser", () => {
  it("parses text-based PDFs with page-level traceability", async () => {
    const buffer = await readFile(fixturePath("textbook-sample.pdf"));
    const result = await parseDocumentBuffer({
      fileType: "PDF",
      buffer,
      filename: "textbook-sample.pdf",
    });

    expect(result.parseMode).toBe("PDF_TEXT");
    expect(result.pageCount).toBe(2);
    expect(result.sourceSpans.length).toBeGreaterThan(2);
    expect(result.chunks.length).toBeGreaterThan(0);
    expect(result.ocrRun).toBeUndefined();
    expect(result.sourceSpans.every((span) => span.traceRef.includes(":page:"))).toBe(
      true,
    );
  });

  it(
    "processes scanned-style PDFs through OCR before chunking",
    async () => {
      const buffer = await readFile(fixturePath("scanned-notes.pdf"));
      const result = await parseDocumentBuffer({
        fileType: "PDF",
        buffer,
        filename: "scanned-notes.pdf",
      });

      expect(result.parseMode).toBe("PDF_SCANNED");
      expect(result.ocrRun).toBeDefined();
      expect(result.ocrRun?.pages.length).toBeGreaterThan(0);
      expect(result.sourceSpans.every((span) => span.kind === "OCR_TEXT")).toBe(true);
      expect(
        result.warnings.some((warning) =>
          ["OCR_REQUIRED", "OCR_WEAK", "DIAGRAM_HEAVY", "TABLE_LOSS"].includes(
            warning.code,
          ),
        ),
      ).toBe(true);
    },
    120_000,
  );

  it("parses DOCX structure and warns about embedded visuals", async () => {
    const buffer = await readFile(fixturePath("lesson-outline.docx"));
    const result = await parseDocumentBuffer({
      fileType: "DOCX",
      buffer,
      filename: "lesson-outline.docx",
    });

    expect(result.parseMode).toBe("DOCX_NATIVE");
    expect(result.sourceSpans.length).toBeGreaterThan(2);
    expect(result.chunks.length).toBeGreaterThan(0);
    expect(result.warnings.some((warning) => warning.code === "DOCX_VISUAL_LOSS")).toBe(
      true,
    );
    expect(result.sourceSpans.some((span) => span.headingPath.length > 1)).toBe(true);
  });

  it("derives page counts for PDF and DOCX uploads", async () => {
    const pdfBuffer = await readFile(fixturePath("textbook-sample.pdf"));
    const docxBuffer = await readFile(fixturePath("lesson-outline.docx"));

    const pdfPages = await derivePageCountFromUpload({
      fileType: "PDF",
      buffer: pdfBuffer,
    });
    const docxPages = await derivePageCountFromUpload({
      fileType: "DOCX",
      buffer: docxBuffer,
    });

    expect(pdfPages).toBe(2);
    expect(docxPages).toBeGreaterThanOrEqual(1);
  });
});
