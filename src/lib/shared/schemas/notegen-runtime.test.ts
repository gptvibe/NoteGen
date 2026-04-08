import { describe, expect, it } from "vitest";

import {
  NOTEGEN_RUNTIME_SCHEMA_VERSION,
  citationPayloadSchema,
  draftNotePackSchema,
  examProfilePayloadSchema,
  extractedEvidenceSchema,
  ocrBlockPayloadSchema,
  ocrPagePayloadSchema,
  ocrQualityReportSchema,
  parseQualityReportSchema,
  prioritizedEvidenceSchema,
  providerCallMetricsSchema,
  verificationMetricsSchema,
  verifiedNotePackSchema,
  warningBundleSchema,
} from "@/lib/shared/schemas/notegen-runtime";

const sampleWarningBundle = {
  schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
  warnings: [
    {
      code: "OCR_WEAK",
      severity: "CAUTION",
      message: "OCR confidence is weak on page 2.",
      scope: "PREPROCESS",
      pageNumbers: [2],
      relatedSourceSpanIds: ["span_2"],
      relatedChunkIds: [],
      relatedNoteItemIds: [],
      metadata: {
        traceRef: "doc_1:page:2:span:0",
      },
    },
  ],
  summary: {
    total: 1,
    infoCount: 0,
    cautionCount: 1,
    criticalCount: 0,
  },
} as const;

const sampleCitation = {
  schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
  sourceSpanId: "span_1",
  documentId: "doc_1",
  documentChunkId: "chunk_1",
  traceRef: "doc_1:page:1:span:0",
  pageNumber: 1,
  startOffset: 0,
  endOffset: 64,
  snippet: "Acids donate protons, while bases accept protons.",
  strength: "STRONG",
  supportConfidence: 0.96,
  isOcrDerived: false,
} as const;

const sampleProvenance = {
  sourceSpanIds: ["span_1"],
  documentChunkIds: ["chunk_1"],
  documentIds: ["doc_1"],
  pageNumbers: [1],
  traceRefs: ["doc_1:page:1:span:0"],
  parseMode: "PDF_TEXT",
  isOcrDerived: false,
} as const;

describe("notegen runtime schemas", () => {
  it("validates OCR payloads and quality reports", () => {
    const block = ocrBlockPayloadSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      blockId: "block_1",
      pageNumber: 2,
      blockType: "PARAGRAPH",
      text: "Indicator changes colour near the endpoint.",
      confidence: 0.69,
      readingOrder: 0,
      boundingBox: {
        x: 12,
        y: 24,
        width: 320,
        height: 48,
        unit: "PIXEL",
      },
      sourceSpanIds: ["span_2"],
      traceRef: "doc_1:page:2:block:0",
    });

    const page = ocrPagePayloadSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      pageNumber: 2,
      confidence: 0.69,
      text: "Indicator changes colour near the endpoint.",
      blockCount: 1,
      blocks: [block],
      visuallyDependent: true,
      formulaHeavy: false,
      tableLossRisk: false,
      incomplete: false,
    });

    const parseReport = parseQualityReportSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      documentId: "doc_1",
      fileType: "PDF",
      parseMode: "PDF_SCANNED",
      pageCount: 2,
      overallConfidence: 0.72,
      textLayerDetected: false,
      ocrRequired: true,
      ocrApplied: true,
      weakPageNumbers: [2],
      visuallyDependentPages: [2],
      formulaHeavyPages: [],
      tableLossRiskPages: [],
      incompletePages: [],
      warnings: sampleWarningBundle,
    });

    const ocrReport = ocrQualityReportSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      documentId: "doc_1",
      ocrRunId: "ocr_1",
      engine: "tesseract",
      overallConfidence: 0.69,
      lowConfidenceThreshold: 0.72,
      pageCount: 1,
      lowConfidencePageNumbers: [2],
      pages: [page],
      warnings: sampleWarningBundle,
    });

    expect(block.blockType).toBe("PARAGRAPH");
    expect(parseReport.ocrRequired).toBe(true);
    expect(ocrReport.pages[0]?.blocks[0]?.boundingBox?.width).toBe(320);
  });

  it("validates evidence, draft, verified, and metrics payloads", () => {
    const extracted = extractedEvidenceSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      evidenceId: "evidence_1",
      statement: "Acids donate protons, while bases accept protons.",
      kind: "definition",
      prioritySeed: 84,
      supportConfidence: 0.96,
      pageNumbers: [1],
      examGrounded: true,
      provenance: sampleProvenance,
      citationCandidates: [sampleCitation],
    });

    const prioritized = prioritizedEvidenceSchema.parse({
      ...extracted,
      priorityScore: 91,
      sectionKey: "study-core",
      recallPrompt:
        "Can you restate this from memory: Acids donate protons, while bases accept protons?",
      priorityReasons: ["standard mode weighting"],
      examProfileInfluenced: false,
    });

    const draft = draftNotePackSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      title: "Standard Draft Study Notes",
      mode: "STANDARD",
      sections: [
        {
          key: "study-core",
          title: "Study Core",
          items: [
            {
              itemId: prioritized.evidenceId,
              claim: prioritized.statement,
              kind: prioritized.kind,
              sectionKey: prioritized.sectionKey,
              title: "Key Definition",
              recallPrompt: prioritized.recallPrompt,
              supportConfidence: prioritized.supportConfidence,
              provenance: prioritized.provenance,
              citationCandidates: prioritized.citationCandidates,
            },
          ],
        },
      ],
      warnings: sampleWarningBundle,
      sourceDocumentIds: ["doc_1"],
    });

    const verified = verifiedNotePackSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      title: "Standard Verified Study Notes",
      mode: "STANDARD",
      sections: [
        {
          key: "study-core",
          title: "Study Core",
          items: [
            {
              itemId: "evidence_1",
              title: "Key Definition",
              claim: "Acids donate protons, while bases accept protons.",
              kind: "definition",
              recallPrompt:
                "Can you restate this from memory: Acids donate protons, while bases accept protons?",
              supportConfidence: 0.96,
              provenance: sampleProvenance,
              citations: [sampleCitation],
              claimClassification: "SUPPORTED",
              cleanupActions: [],
            },
          ],
        },
      ],
      warnings: sampleWarningBundle,
      cleanupLog: [],
    });

    const metrics = verificationMetricsSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      verifiedClaims: 1,
      supportedClaims: 1,
      partiallySupportedClaims: 0,
      weakOcrClaims: 0,
      weakenedClaims: 0,
      simplifiedClaims: 0,
      removedClaims: 0,
      unsupportedClaims: 0,
    });

    expect(draft.sections[0]?.items[0]?.citationCandidates.length).toBe(1);
    expect(verified.sections[0]?.items[0]?.claimClassification).toBe("SUPPORTED");
    expect(metrics.verifiedClaims).toBe(1);
  });

  it("validates warnings, citations, provider metrics, and exam profile payloads", () => {
    const warningBundle = warningBundleSchema.parse(sampleWarningBundle);
    const citation = citationPayloadSchema.parse(sampleCitation);
    const providerMetrics = providerCallMetricsSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      providerName: "openai",
      adapterKey: "openai-responses",
      model: "gpt-5.4-mini",
      operation: "VERIFY",
      requestId: "req_1",
      attempt: 1,
      latencyMs: 1532,
      inputTokens: 2200,
      outputTokens: 680,
      totalTokens: 2880,
      usedStructuredOutput: true,
      usedReasoningControls: true,
      cacheHit: false,
      successful: true,
    });
    const examProfile = examProfilePayloadSchema.parse({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      examProfileId: "profile_1",
      name: "AQA GCSE Chemistry",
      board: "AQA",
      qualification: "GCSE",
      subject: "Chemistry",
      groundedByEvidence: true,
      groundingMode: "HYBRID",
      commandWords: ["explain", "compare"],
      questionPatterns: ["Explain why the indicator changes colour."],
      evidenceSourceSpanIds: ["span_1"],
      evidenceDocumentIds: ["doc_1"],
      notes: "Teacher scheme-of-work evidence uploaded.",
    });

    expect(warningBundle.summary.cautionCount).toBe(1);
    expect(citation.sourceSpanId).toBe("span_1");
    expect(providerMetrics.operation).toBe("VERIFY");
    expect(examProfile.groundingMode).toBe("HYBRID");
  });

  it("rejects verified note items that do not carry citations", () => {
    expect(() =>
      verifiedNotePackSchema.parse({
        schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
        title: "Broken Pack",
        mode: "CRAM",
        sections: [
          {
            key: "pass-this-fast",
            title: "Pass This Fast",
            items: [
              {
                itemId: "item_1",
                title: "Claim",
                claim: "Unsupported claim",
                kind: "fact",
                recallPrompt: "Recall this",
                supportConfidence: 0.2,
                provenance: {
                  ...sampleProvenance,
                  isOcrDerived: true,
                },
                citations: [],
                claimClassification: "UNSUPPORTED_REMOVED",
                cleanupActions: ["REMOVED"],
              },
            ],
          },
        ],
        warnings: sampleWarningBundle,
        cleanupLog: [],
      }),
    ).toThrow();
  });
});
