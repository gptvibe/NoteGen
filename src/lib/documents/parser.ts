import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";

import type { OCRBlockType } from "@prisma/client";
import { createCanvas } from "@napi-rs/canvas";
import JSZip from "jszip";
import { createWorker } from "tesseract.js";

import type {
  ParsedChunk,
  ParsedDocumentResult,
  ParsedOCRBlock,
  ParsedOCRPage,
  ParsedSourceSpan,
  ParsedWarning,
} from "@/lib/documents/contracts";

type PDFPageAnalysis = {
  pageNumber: number;
  lines: string[];
  text: string;
  textLength: number;
  imageOps: number;
  likelyMultiColumn: boolean;
  headingHints: string[];
  renderPng?: Buffer;
};

type DOCXParagraph = {
  index: number;
  text: string;
  headingLevel?: number;
  isList: boolean;
};

function sha256(input: Buffer | string) {
  return createHash("sha256").update(input).digest("hex");
}

function stableId(prefix: string, value: string) {
  return `${prefix}_${sha256(value).slice(0, 20)}`;
}

function clampScore(value: number) {
  return Math.max(0, Math.min(1, value));
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((total, value) => total + value, 0) / values.length;
}

function decodeXmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeWhitespace(value: string) {
  return value
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function paragraphTextFromXml(paragraphXml: string) {
  const withTabs = paragraphXml.replace(/<w:tab\s*\/>/g, "\t");
  const withBreaks = withTabs.replace(/<w:br[^>]*\/>/g, "\n");
  const textMatches = [...withBreaks.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)];

  return normalizeWhitespace(
    decodeXmlEntities(textMatches.map((match) => match[1]).join("")),
  );
}

function detectHeadingLevel(styleValue?: string) {
  if (!styleValue) {
    return undefined;
  }

  const match = styleValue.match(/Heading\s*([1-6])/i);
  return match ? Number(match[1]) : undefined;
}

function classifyOCRBlockType(text: string): OCRBlockType {
  const normalized = text.trim();

  if (!normalized) {
    return "UNKNOWN";
  }

  if (/^(\d+[\.\)]|-|•|\*)\s+/.test(normalized)) {
    return "LIST";
  }

  if (normalized.includes("|") || /\s{3,}/.test(normalized)) {
    return "TABLE";
  }

  if (
    normalized.length < 90 &&
    /^[A-Z0-9\s\-:,()]+$/.test(normalized) &&
    normalized.split(/\s+/).length <= 10
  ) {
    return "HEADING";
  }

  return "PARAGRAPH";
}

function detectFormulaLoss(text: string, confidence: number) {
  return confidence < 0.82 && /[=+\-/*^()[\]{}]|log|sin|cos|tan|sqrt/i.test(text);
}

function detectHandwritingNoise(text: string, confidence: number) {
  const noisyTokens = text.split(/\s+/).filter((token) => token.length === 1).length;
  return confidence < 0.68 && noisyTokens >= 5;
}

function extractHeadingHints(lines: Array<{ text: string; fontSize: number }>) {
  return lines
    .filter(
      (line) =>
        line.text.length > 0 &&
        line.text.length <= 80 &&
        (line.fontSize >= 15 || /^[A-Z0-9\s\-:()]+$/.test(line.text)),
    )
    .map((line) => line.text);
}

async function loadPdfModule() {
  return import("pdfjs-dist/legacy/build/pdf.mjs");
}

async function analyzePdf(buffer: Buffer, renderForOcr: boolean) {
  const pdfjs = await loadPdfModule();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });
  const pdf = await loadingTask.promise;
  const pages: PDFPageAnalysis[] = [];
  let totalTextLength = 0;
  let totalImageOps = 0;

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{
      str?: string;
      transform?: number[];
      height?: number;
      width?: number;
    }>;
    const operatorList = await page.getOperatorList();
    const textItems = items.filter((item) => item.str?.trim());
    const linesByY = new Map<number, Array<{ text: string; x: number; fontSize: number }>>();

    for (const item of textItems) {
      const y = Math.round(item.transform?.[5] ?? 0);
      const x = item.transform?.[4] ?? 0;
      const fontSize = item.height ?? 12;
      const existing = linesByY.get(y) ?? [];

      existing.push({
        text: item.str!.trim(),
        x,
        fontSize,
      });
      linesByY.set(y, existing);
    }

    const sortedLines = [...linesByY.entries()]
      .sort((left, right) => right[0] - left[0])
      .map(([, lineItems]) =>
        lineItems
          .sort((left, right) => left.x - right.x)
          .map((item) => item.text)
          .join(" ")
          .trim(),
      )
      .filter(Boolean);
    const lineMeta = [...linesByY.entries()]
      .sort((left, right) => right[0] - left[0])
      .map(([, lineItems]) => ({
        text: lineItems
          .sort((left, right) => left.x - right.x)
          .map((item) => item.text)
          .join(" ")
          .trim(),
        fontSize: Math.max(...lineItems.map((item) => item.fontSize)),
      }));
    const text = normalizeWhitespace(sortedLines.join("\n"));
    const textLength = text.replace(/\s+/g, "").length;
    const imageOps = operatorList.fnArray.filter((op) =>
      [
        pdfjs.OPS.paintImageXObject,
        pdfjs.OPS.paintInlineImageXObject,
        pdfjs.OPS.paintImageMaskXObject,
      ].includes(op),
    ).length;
    const xValues = textItems.map((item) => item.transform?.[4] ?? 0);
    const maxX = Math.max(0, ...xValues);
    const minX = Math.min(maxX, ...xValues);
    const likelyMultiColumn =
      textItems.length > 12 && minX < maxX * 0.35 && xValues.some((x) => x > maxX * 0.6);
    let renderPng: Buffer | undefined;

    if (renderForOcr) {
      const viewport = page.getViewport({ scale: 2 });
      const canvas = createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height),
      );
      const context = canvas.getContext("2d");

      await page.render({
        canvasContext: context as never,
        canvas: canvas as never,
        viewport,
      }).promise;

      renderPng = canvas.toBuffer("image/png");
    }

    totalTextLength += textLength;
    totalImageOps += imageOps;
    pages.push({
      pageNumber,
      lines: sortedLines,
      text,
      textLength,
      imageOps,
      likelyMultiColumn,
      headingHints: extractHeadingHints(lineMeta),
      renderPng,
    });

    page.cleanup();
  }

  await pdf.cleanup();
  await pdf.destroy();

  const isScanned =
    totalTextLength < pdf.numPages * 80 && totalImageOps >= Math.max(1, pdf.numPages - 1);

  return {
    pageCount: pdf.numPages,
    pages,
    isScanned,
  };
}

async function runOcrOnPageImages(
  idScope: string,
  pages: PDFPageAnalysis[],
): Promise<{
  averageConfidence: number;
  qualityScore: number;
  pages: ParsedOCRPage[];
  warnings: ParsedWarning[];
}> {
  const worker = await createWorker("eng", 1, {
    cachePath: path.join(tmpdir(), "notegen-tesseract"),
  });
  const warnings: ParsedWarning[] = [];
  const ocrPages: ParsedOCRPage[] = [];

  try {
    for (const page of pages) {
      if (!page.renderPng) {
        continue;
      }

      const result = await worker.recognize(page.renderPng);
      const rawText = normalizeWhitespace(result.data.text ?? "");
      const confidence = clampScore((result.data.confidence ?? 0) / 100);
      const blockCandidates = (result.data.blocks ?? []).map((block, index) => {
          const text = normalizeWhitespace(block.text ?? "");

          if (!text) {
            return null;
          }

          const bbox = block.bbox
            ? {
                x: block.bbox.x0,
                y: block.bbox.y0,
                width: Math.max(0, block.bbox.x1 - block.bbox.x0),
                height: Math.max(0, block.bbox.y1 - block.bbox.y0),
                unit: "PIXEL" as const,
              }
            : undefined;

          return {
            id: stableId(
              "ocrblk",
              `${idScope}:${page.pageNumber}:${index}:${text}`,
            ),
            pageNumber: page.pageNumber,
            blockType: classifyOCRBlockType(text),
            rawText: block.text ?? text,
            text,
            confidence: clampScore((block.confidence ?? result.data.confidence ?? 0) / 100),
            boundingBox: bbox,
          } satisfies ParsedOCRBlock;
        });
      const blocks = blockCandidates.filter(
        (block): block is NonNullable<typeof block> => block !== null,
      );

      const cleanText = normalizeWhitespace(
        blocks.length > 0 ? blocks.map((block) => block.text).join("\n") : rawText,
      );
      const layoutRiskPenalty =
        page.imageOps > 0 && cleanText.length < 180 ? 0.28 : 0;
      const qualityScore = clampScore(
        confidence -
          layoutRiskPenalty -
          (blocks.some((block) => block.blockType === "TABLE") ? 0.06 : 0) -
          (detectHandwritingNoise(cleanText, confidence) ? 0.08 : 0),
      );
      const warningFlags: string[] = [];

      if (confidence < 0.72 || qualityScore < 0.72) {
        warningFlags.push("low-confidence");
        warnings.push({
          code: "OCR_WEAK",
          severity: "CAUTION",
          message: `OCR confidence is weak on page ${page.pageNumber}, or the scanned layout reduces trust in the extracted reading order.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      if (detectFormulaLoss(cleanText, confidence)) {
        warningFlags.push("formula-loss");
        warnings.push({
          code: "FORMULA_HEAVY",
          severity: "CAUTION",
          message: `Page ${page.pageNumber} appears formula-heavy and OCR may have degraded symbolic notation.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      if (blocks.some((block) => block.blockType === "TABLE")) {
        warningFlags.push("table-risk");
        warnings.push({
          code: "TABLE_LOSS",
          severity: "CAUTION",
          message: `Page ${page.pageNumber} appears to contain table-like content that may have lost layout fidelity in OCR.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      if (page.imageOps > 0 && cleanText.length < 180) {
        warningFlags.push("diagram-heavy");
        warnings.push({
          code: "DIAGRAM_HEAVY",
          severity: "CAUTION",
          message: `Page ${page.pageNumber} looks diagram-heavy and may depend on visuals that OCR could not fully represent.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      if (page.likelyMultiColumn) {
        warningFlags.push("multi-column");
        warnings.push({
          code: "MULTI_COLUMN_ORDER",
          severity: "INFO",
          message: `Page ${page.pageNumber} may have multi-column layout, so OCR reading order should be checked.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      if (detectHandwritingNoise(cleanText, confidence)) {
        warningFlags.push("handwriting-noise");
        warnings.push({
          code: "HANDWRITING_NOISE",
          severity: "INFO",
          message: `Page ${page.pageNumber} appears to include handwriting or annotation noise.`,
          pageNumbers: [page.pageNumber],
          relatedSpanIds: [],
        });
      }

      ocrPages.push({
        id: stableId("ocrpg", `${idScope}:${page.pageNumber}`),
        pageNumber: page.pageNumber,
        confidence,
        rawText,
        cleanText,
        text: cleanText,
        qualityScore,
        warningFlags,
        blocks:
          blocks.length > 0
            ? blocks
            : [
                {
                  id: stableId(
                    "ocrblk",
                    `${idScope}:${page.pageNumber}:fallback`,
                  ),
                  pageNumber: page.pageNumber,
                  blockType: classifyOCRBlockType(cleanText),
                  rawText,
                  text: cleanText,
                  confidence,
                },
              ],
      });
    }
  } finally {
    await worker.terminate();
  }

  return {
    averageConfidence: average(ocrPages.map((page) => page.confidence)),
    qualityScore: average(ocrPages.map((page) => page.qualityScore)),
    pages: ocrPages,
    warnings,
  };
}

function buildHeadingPath(baseTitle: string, headingStack: string[], fallbackPage: number) {
  return headingStack.length > 0
    ? [baseTitle, ...headingStack]
    : [baseTitle, `Page ${fallbackPage}`];
}

function createChunks(args: {
  sourceFingerprint: string;
  sourceSpans: ParsedSourceSpan[];
  maxChars?: number;
}) {
  const maxChars = args.maxChars ?? 1200;
  const chunks: ParsedChunk[] = [];
  let current: ParsedChunk | null = null;

  for (const span of args.sourceSpans) {
    const headingKey = span.headingPath.join(" > ");

    if (
      !current ||
      current.text.length + span.text.length > maxChars ||
      current.headingPath.join(" > ") !== headingKey
    ) {
      if (current) {
        chunks.push(current);
      }

      current = {
        id: stableId(
          "chunk",
          `${args.sourceFingerprint}:${chunks.length}:${headingKey}:${span.id}`,
        ),
        chunkIndex: chunks.length,
        headingPath: span.headingPath,
        text: span.text,
        startPage: span.pageNumber,
        endPage: span.pageNumber,
        confidence: span.confidence,
        parseQualityScore: span.confidence,
        coverageScore: 1,
        sourceSpanIds: [span.id],
        tags: [
          span.kind === "OCR_TEXT" ? "ocr" : "native",
          span.visualRisk ? "visual-risk" : "",
        ].filter(Boolean),
      };

      continue;
    }

    current.text = normalizeWhitespace(`${current.text}\n${span.text}`);
    current.endPage = span.pageNumber;
    current.confidence = average([current.confidence, span.confidence]);
    current.parseQualityScore = average([
      current.parseQualityScore ?? current.confidence,
      span.confidence,
    ]);
    current.sourceSpanIds.push(span.id);
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

async function parsePdf(args: {
  buffer: Buffer;
  filename: string;
  namespace?: string;
}): Promise<ParsedDocumentResult> {
  const sourceFingerprint = sha256(args.buffer);
  const idScope = `${args.namespace ?? args.filename}:${sourceFingerprint}`;
  const analysis = await analyzePdf(args.buffer, true);
  const warnings: ParsedWarning[] = [];

  if (analysis.isScanned) {
    const ocr = await runOcrOnPageImages(idScope, analysis.pages);
    const headingStack: string[] = [];
    const sourceSpans: ParsedSourceSpan[] = ocr.pages.flatMap((page) => {
      const pageHeading =
        analysis.pages.find((entry) => entry.pageNumber === page.pageNumber)?.headingHints[0];

      if (pageHeading) {
        headingStack.splice(0, headingStack.length, pageHeading);
      }

      return page.blocks.map((block, index) => ({
        id: stableId(
          "span",
          `${idScope}:${page.pageNumber}:${block.id}:${index}:${block.text}`,
        ),
        traceRef: `${idScope}:page:${page.pageNumber}:ocr:${index}`,
        pageNumber: page.pageNumber,
        startOffset: index === 0 ? 0 : Math.max(0, page.cleanText.indexOf(block.text)),
        endOffset:
          Math.max(0, page.cleanText.indexOf(block.text)) + block.text.length,
        text: block.text,
        confidence: block.confidence,
        kind: "OCR_TEXT",
        visualRisk: block.blockType === "TABLE" || page.warningFlags.includes("diagram-heavy"),
        ocrPageId: page.id,
        ocrBlockId: block.id,
        headingPath: buildHeadingPath(args.filename, headingStack, page.pageNumber),
      }));
    });

    warnings.push({
      code: "OCR_REQUIRED",
      severity: "INFO",
      message: `${args.filename} was detected as scanned-image based and was processed through OCR before chunking.`,
      pageNumbers: [],
      relatedSpanIds: [],
    });
    warnings.push(...ocr.warnings);

    const chunks = createChunks({
      sourceFingerprint,
      sourceSpans,
    });
    const parseConfidence = average(sourceSpans.map((span) => span.confidence));
    const coverageScore = clampScore(
      average(
        ocr.pages.map((page) =>
          page.cleanText.length > 40 ? 1 : page.cleanText.length / 40,
        ),
      ),
    );
    const parseQualityScore = clampScore(
      average([parseConfidence, coverageScore, ocr.qualityScore]),
    );
    const derivedMarkdown = ocr.pages
      .map((page) => `## Page ${page.pageNumber}\n\n${page.cleanText}`)
      .join("\n\n");

    return {
      parseMode: "PDF_SCANNED",
      pageCount: analysis.pageCount,
      parseConfidence,
      parseQualityScore,
      coverageScore,
      derivedMarkdown,
      sourceFingerprint,
      sourceSpans,
      chunks,
      warnings,
      ocrRun: {
        id: stableId("ocrrun", `${idScope}:ocr`),
        engine: "tesseract.js",
        qualityScore: ocr.qualityScore,
        averageConfidence: ocr.averageConfidence,
        pages: ocr.pages,
        metadata: {
          pageCount: ocr.pages.length,
          sourceFingerprint,
        },
      },
      metrics: {
        pageCount: analysis.pageCount,
        scannedPdf: true,
        parseQualityScore,
        coverageScore,
        ocrQualityScore: ocr.qualityScore,
      },
    };
  }

  const sourceSpans: ParsedSourceSpan[] = [];
  const headingStack: string[] = [];

  for (const page of analysis.pages) {
    if (page.textLength < 60 && page.imageOps > 0) {
      warnings.push({
        code: "VISUAL_LOSS",
        severity: "CAUTION",
        message: `Page ${page.pageNumber} is image-heavy with limited text extraction, so visuals may carry important meaning.`,
        pageNumbers: [page.pageNumber],
        relatedSpanIds: [],
      });
    }

    if (page.likelyMultiColumn) {
      warnings.push({
        code: "MULTI_COLUMN_ORDER",
        severity: "INFO",
        message: `Page ${page.pageNumber} may have multi-column ordering, so extracted reading order should be reviewed.`,
        pageNumbers: [page.pageNumber],
        relatedSpanIds: [],
      });
    }

    if (page.imageOps > 2 && page.textLength < 120) {
      warnings.push({
        code: "DIAGRAM_HEAVY",
        severity: "CAUTION",
        message: `Page ${page.pageNumber} appears diagram-heavy and may not be fully captured by text extraction alone.`,
        pageNumbers: [page.pageNumber],
        relatedSpanIds: [],
      });
    }

    if (page.headingHints.length > 0) {
      headingStack.splice(0, headingStack.length, page.headingHints[0]!);
    }

    const paragraphs = page.text
      .split(/\n{2,}|\n/)
      .map((paragraph) => normalizeWhitespace(paragraph))
      .filter((paragraph) => paragraph.length >= 20);

    let runningOffset = 0;

    for (const [index, paragraph] of paragraphs.entries()) {
      const startOffset = page.text.indexOf(paragraph, runningOffset);
      const endOffset = startOffset + paragraph.length;
      const spanId = stableId(
        "span",
        `${idScope}:${page.pageNumber}:${index}:${paragraph}`,
      );

      runningOffset = endOffset;
      sourceSpans.push({
        id: spanId,
        traceRef: `${idScope}:page:${page.pageNumber}:text:${index}`,
        pageNumber: page.pageNumber,
        startOffset,
        endOffset,
        text: paragraph,
        confidence: page.textLength < 50 ? 0.74 : 0.96,
        kind: "NATIVE_TEXT",
        visualRisk: page.imageOps > 0 && page.textLength < 120,
        headingPath: buildHeadingPath(args.filename, headingStack, page.pageNumber),
      });
    }
  }

  const parseConfidence = average(sourceSpans.map((span) => span.confidence));
  const coverageScore = clampScore(
    average(
      analysis.pages.map((page) =>
        page.textLength > 80 ? 1 : Math.max(0.1, page.textLength / 80),
      ),
    ),
  );
  const parseQualityScore = clampScore(
    average([
      parseConfidence,
      coverageScore,
      warnings.some((warning) => warning.severity === "CAUTION") ? 0.82 : 0.96,
    ]),
  );

  if (parseQualityScore < 0.75) {
    warnings.push({
      code: "PARSE_WEAK",
      severity: "CAUTION",
      message: `${args.filename} extracted with weaker-than-normal text coverage and should be reviewed before note generation.`,
      pageNumbers: [],
      relatedSpanIds: [],
    });
  }

  const chunks = createChunks({
    sourceFingerprint,
    sourceSpans,
  });
  const derivedMarkdown = analysis.pages
    .map((page) => `## Page ${page.pageNumber}\n\n${page.text}`)
    .join("\n\n");

  return {
    parseMode: "PDF_TEXT",
    pageCount: analysis.pageCount,
    parseConfidence,
    parseQualityScore,
    coverageScore,
    derivedMarkdown,
    sourceFingerprint,
    sourceSpans,
    chunks,
    warnings,
    metrics: {
      pageCount: analysis.pageCount,
      scannedPdf: false,
      parseQualityScore,
      coverageScore,
    },
  };
}

async function parseDocx(args: {
  buffer: Buffer;
  filename: string;
  namespace?: string;
}): Promise<ParsedDocumentResult> {
  const sourceFingerprint = sha256(args.buffer);
  const idScope = `${args.namespace ?? args.filename}:${sourceFingerprint}`;
  const zip = await JSZip.loadAsync(args.buffer);
  const documentXml = await zip.file("word/document.xml")?.async("text");

  if (!documentXml) {
    throw new Error("DOCX document.xml is missing.");
  }

  const mediaEntries = Object.keys(zip.files).filter((entry) =>
    entry.startsWith("word/media/"),
  );
  const paragraphMatches = [...documentXml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)];
  const paragraphs: DOCXParagraph[] = paragraphMatches
    .map((match, index) => {
      const paragraphXml = match[0];
      const text = paragraphTextFromXml(paragraphXml);
      const styleValue = paragraphXml.match(/<w:pStyle[^>]*w:val="([^"]+)"/)?.[1];
      const headingLevel = detectHeadingLevel(styleValue);
      const isList = paragraphXml.includes("<w:numPr>");

      return {
        index,
        text,
        headingLevel,
        isList,
      };
    })
    .filter((paragraph) => paragraph.text.length > 0);

  const headingStack: string[] = [];
  const sourceSpans: ParsedSourceSpan[] = [];
  let documentOffset = 0;

  for (const paragraph of paragraphs) {
    if (paragraph.headingLevel) {
      headingStack.splice(paragraph.headingLevel - 1);
      headingStack[paragraph.headingLevel - 1] = paragraph.text;
    }

    const startOffset = documentOffset;
    const endOffset = startOffset + paragraph.text.length;
    documentOffset = endOffset + 1;

    sourceSpans.push({
      id: stableId(
        "span",
        `${idScope}:docx:${paragraph.index}:${paragraph.text}`,
      ),
      traceRef: `${idScope}:docx:paragraph:${paragraph.index}`,
      pageNumber: 1,
      startOffset,
      endOffset,
      text: paragraph.text,
      confidence: 0.97,
      kind: "NATIVE_TEXT",
      visualRisk: false,
      headingPath:
        headingStack.length > 0
          ? [args.filename, ...headingStack]
          : [args.filename, "Document Body"],
    });
  }

  const warnings: ParsedWarning[] = [];

  if (mediaEntries.length > 0) {
    warnings.push({
      code: "DOCX_VISUAL_LOSS",
      severity: "INFO",
      message: `${args.filename} contains embedded visuals that may not be fully represented in text extraction.`,
      pageNumbers: [],
      relatedSpanIds: [],
    });
  }

  const chunks = createChunks({
    sourceFingerprint,
    sourceSpans,
  });
  const parseConfidence = average(sourceSpans.map((span) => span.confidence));
  const coverageScore = sourceSpans.length > 0 ? 1 : 0;
  const parseQualityScore = clampScore(
    average([parseConfidence, coverageScore, mediaEntries.length > 0 ? 0.9 : 0.98]),
  );
  const derivedMarkdown = sourceSpans
    .map((span) => {
      const title = span.headingPath.at(-1) ?? "Section";
      return `## ${title}\n\n${span.text}`;
    })
    .join("\n\n");

  return {
    parseMode: "DOCX_NATIVE",
    pageCount: 1,
    parseConfidence,
    parseQualityScore,
    coverageScore,
    derivedMarkdown,
    sourceFingerprint,
    sourceSpans,
    chunks,
    warnings,
    metrics: {
      paragraphCount: sourceSpans.length,
      parseQualityScore,
      coverageScore,
      mediaCount: mediaEntries.length,
    },
  };
}

export async function derivePageCountFromUpload(args: {
  fileType: "PDF" | "DOCX";
  buffer: Buffer;
}) {
  if (args.fileType === "PDF") {
    const analysis = await analyzePdf(args.buffer, false);
    return analysis.pageCount;
  }

  const zip = await JSZip.loadAsync(args.buffer);
  const appXml = await zip.file("docProps/app.xml")?.async("text");
  const pageCount = appXml?.match(/<Pages>(\d+)<\/Pages>/)?.[1];

  if (pageCount) {
    return Number(pageCount);
  }

  const documentXml = await zip.file("word/document.xml")?.async("text");
  const paragraphCount =
    documentXml?.match(/<w:p\b[\s\S]*?<\/w:p>/g)?.length ?? 1;

  return Math.max(1, Math.ceil(paragraphCount / 8));
}

export async function parseDocumentBuffer(args: {
  fileType: "PDF" | "DOCX";
  buffer: Buffer;
  filename: string;
  namespace?: string;
}) {
  if (args.fileType === "PDF") {
    return parsePdf(args);
  }

  return parseDocx(args);
}
