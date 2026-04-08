import { evaluatePlanAllowance, type PlanCode } from "@/lib/billing/plans";
import { renderVerifiedNotePackMarkdown } from "@/lib/notegen/markdown";
import {
  NOTEGEN_RUNTIME_SCHEMA_VERSION,
  createWarningBundle,
  noteJobRequestSchema,
  noteJobResponseSchema,
  type CanonicalDocument,
  type CitationPayload,
  type DraftPassOutput,
  type ExamProfile,
  type EvidenceItem,
  type ExtractPassOutput,
  type NoteJobRequest,
  type NoteMode,
  type OCRQualityReport,
  type ParseQualityReport,
  type PreprocessOutput,
  type PrioritizePassOutput,
  type UploadedDocument,
  type VerifyPassOutput,
  type WarningRecord,
} from "@/lib/notegen/schemas";
import { createId } from "@/lib/utils";

const PASS_NAMES = ["EXTRACT", "PRIORITIZE", "DRAFT", "VERIFY"] as const;
const LOW_CONFIDENCE_OCR_THRESHOLD = 0.72;

function uniqueWarnings(warnings: WarningRecord[]) {
  const seen = new Set<string>();

  return warnings.filter((warning) => {
    const key = [
      warning.code,
      warning.scope,
      warning.message,
      warning.documentId ?? "",
      warning.pageNumbers.join(","),
      warning.relatedSourceSpanIds.join(","),
    ].join(":");

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

function inferParseMode(document: UploadedDocument) {
  if (document.fileType === "DOCX") {
    return "DOCX_NATIVE" as const;
  }

  if (document.parseHints.pdfHasTextLayer === false) {
    return "PDF_SCANNED" as const;
  }

  const textCharacterCount = document.pages.reduce(
    (total, page) => total + page.text.trim().length,
    0,
  );

  return textCharacterCount < document.pages.length * 40
    ? ("PDF_SCANNED" as const)
    : ("PDF_TEXT" as const);
}

function buildTraceRef(documentId: string, pageNumber: number, index: number) {
  return `${documentId}:page:${pageNumber}:span:${index}`;
}

function createWarning(
  warning: Pick<WarningRecord, "code" | "severity" | "message"> &
    Partial<Omit<WarningRecord, "code" | "severity" | "message">>,
): WarningRecord {
  return {
    scope: "PREPROCESS",
    pageNumbers: [],
    relatedSourceSpanIds: [],
    relatedChunkIds: [],
    relatedNoteItemIds: [],
    metadata: {},
    ...warning,
  };
}

function createCitationCandidate(
  span: CanonicalDocument["sourceSpans"][number],
  documentChunkId: string,
): CitationPayload {
  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    sourceSpanId: span.id,
    documentId: span.documentId,
    documentChunkId,
    traceRef: span.traceRef,
    pageNumber: span.pageNumber,
    startOffset: span.startOffset,
    endOffset: span.endOffset,
    snippet: span.text.length > 120 ? `${span.text.slice(0, 117)}...` : span.text,
    strength:
      span.confidence >= 0.85
        ? "STRONG"
        : span.confidence >= LOW_CONFIDENCE_OCR_THRESHOLD
          ? "PARTIAL"
          : "WEAK",
    supportConfidence: span.confidence,
    isOcrDerived: span.kind === "OCR_TEXT",
    ocrConfidence: span.kind === "OCR_TEXT" ? span.confidence : undefined,
  };
}

function preprocessDocument(document: UploadedDocument): {
  canonicalDocument: CanonicalDocument;
  parseQualityReport: ParseQualityReport;
  ocrQualityReport?: OCRQualityReport;
} {
  const parseMode = inferParseMode(document);
  const warnings: WarningRecord[] = [];

  const sourceSpans = document.pages
    .map((page, index) => {
      const pageText =
        parseMode === "PDF_SCANNED"
          ? page.ocrText?.trim() || page.text.trim()
          : page.text.trim();

      if (!pageText) {
        return null;
      }

      const spanId = createId("span");
      const traceRef = buildTraceRef(document.id, page.pageNumber, index);
      const kind: CanonicalDocument["sourceSpans"][number]["kind"] =
        parseMode === "PDF_SCANNED" ? "OCR_TEXT" : "NATIVE_TEXT";

      if (parseMode === "PDF_SCANNED" && page.confidence < LOW_CONFIDENCE_OCR_THRESHOLD) {
        warnings.push(
          createWarning({
            code: "OCR_WEAK",
            severity: "CAUTION",
            documentId: document.id,
            message: `OCR confidence is weak on page ${page.pageNumber}; verified notes will use cautious phrasing.`,
            pageNumbers: [page.pageNumber],
            relatedSourceSpanIds: [spanId],
            metadata: {
              traceRef,
              confidence: page.confidence,
            },
          }),
        );
      }

      if (page.visuallyDependent) {
        warnings.push(
          createWarning({
            code: "VISUAL_LOSS",
            severity: "CAUTION",
            documentId: document.id,
            message: `Page ${page.pageNumber} appears visually dependent, so diagrams or labels may be missing from the text trace.`,
            pageNumbers: [page.pageNumber],
            relatedSourceSpanIds: [spanId],
            metadata: {
              traceRef,
            },
          }),
        );
      }

      if (page.formulaHeavy) {
        warnings.push(
          createWarning({
            code: "FORMULA_HEAVY",
            severity: "INFO",
            documentId: document.id,
            message: `Page ${page.pageNumber} is formula-heavy, so symbolic notation should be checked carefully before sharing.`,
            pageNumbers: [page.pageNumber],
            relatedSourceSpanIds: [spanId],
            metadata: {
              traceRef,
            },
          }),
        );
      }

      if (page.tableLossRisk) {
        warnings.push(
          createWarning({
            code: "TABLE_LOSS",
            severity: "CAUTION",
            documentId: document.id,
            message: `Page ${page.pageNumber} may contain tables or layout that were flattened during parsing.`,
            pageNumbers: [page.pageNumber],
            relatedSourceSpanIds: [spanId],
            metadata: {
              traceRef,
            },
          }),
        );
      }

      if (page.incomplete) {
        warnings.push(
          createWarning({
            code: "INCOMPLETE_PARSE",
            severity: "CRITICAL",
            documentId: document.id,
            message: `Page ${page.pageNumber} has incomplete extraction; final notes avoid over-claiming from that page.`,
            pageNumbers: [page.pageNumber],
            relatedSourceSpanIds: [spanId],
            metadata: {
              traceRef,
            },
          }),
        );
      }

      return {
        id: spanId,
        traceRef,
        documentId: document.id,
        pageNumber: page.pageNumber,
        startOffset: 0,
        endOffset: pageText.length,
        text: pageText,
        confidence: page.confidence,
        kind,
        visualRisk: page.visuallyDependent,
      };
    })
    .filter((span): span is NonNullable<typeof span> => Boolean(span));

  if (parseMode === "PDF_SCANNED" && sourceSpans.length === 0) {
    warnings.push(
      createWarning({
        code: "OCR_REQUIRED",
        severity: "CRITICAL",
        documentId: document.id,
        message: `Scanned PDF ${document.filename} has no OCR text available yet, so no final notes can be produced from it safely.`,
      }),
    );
  }

  const chunks = sourceSpans.map((span, index) => ({
    id: createId("chunk"),
    documentId: document.id,
    chunkIndex: index,
    text: span.text,
    headingPath: [document.title],
    startPage: span.pageNumber,
    endPage: span.pageNumber,
    confidence: span.confidence,
    sourceSpanIds: [span.id],
    tags: [
      span.kind === "OCR_TEXT" ? "ocr" : "native",
      span.visualRisk ? "visual-risk" : "",
    ].filter(Boolean),
  }));

  const parseConfidence =
    sourceSpans.length === 0
      ? 0
      : sourceSpans.reduce((total, span) => total + span.confidence, 0) /
        sourceSpans.length;

  if (parseConfidence < 0.7) {
    warnings.push(
      createWarning({
        code: "PARSE_WEAK",
        severity: "CAUTION",
        documentId: document.id,
        message: `${document.filename} parsed with low overall confidence; trust signals are weakened accordingly.`,
        pageNumbers: sourceSpans.map((span) => span.pageNumber),
        relatedSourceSpanIds: sourceSpans.map((span) => span.id),
      }),
    );
  }

  const derivedMarkdown = sourceSpans
    .map((span) => `### Page ${span.pageNumber}\n\n${span.text}`)
    .join("\n\n");

  const dedupedWarnings = uniqueWarnings(warnings);
  const warningBundle = createWarningBundle(dedupedWarnings);

  const parseQualityReport: ParseQualityReport = {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    documentId: document.id,
    fileType: document.fileType,
    parseMode,
    pageCount: document.pages.length,
    overallConfidence: parseConfidence,
    textLayerDetected: document.parseHints.pdfHasTextLayer,
    ocrRequired: parseMode === "PDF_SCANNED",
    ocrApplied: parseMode === "PDF_SCANNED",
    weakPageNumbers: document.pages
      .filter((page) => page.confidence < LOW_CONFIDENCE_OCR_THRESHOLD)
      .map((page) => page.pageNumber),
    visuallyDependentPages: document.pages
      .filter((page) => page.visuallyDependent)
      .map((page) => page.pageNumber),
    formulaHeavyPages: document.pages
      .filter((page) => page.formulaHeavy)
      .map((page) => page.pageNumber),
    tableLossRiskPages: document.pages
      .filter((page) => page.tableLossRisk)
      .map((page) => page.pageNumber),
    incompletePages: document.pages
      .filter((page) => page.incomplete)
      .map((page) => page.pageNumber),
    warnings: warningBundle,
  };

  const ocrPages = document.pages
    .filter(() => parseMode === "PDF_SCANNED")
    .map((page) => ({
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      pageNumber: page.pageNumber,
      confidence: page.confidence,
      text: page.ocrText ?? page.text,
      blockCount: 0,
      blocks: [],
      visuallyDependent: page.visuallyDependent,
      formulaHeavy: page.formulaHeavy,
      tableLossRisk: page.tableLossRisk,
      incomplete: page.incomplete,
    }));

  const ocrQualityReport =
    parseMode === "PDF_SCANNED"
      ? ({
          schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
          documentId: document.id,
          engine: "demo-ocr",
          overallConfidence:
            ocrPages.length === 0
              ? 0
              : ocrPages.reduce((total, page) => total + page.confidence, 0) /
                ocrPages.length,
          lowConfidenceThreshold: LOW_CONFIDENCE_OCR_THRESHOLD,
          pageCount: ocrPages.length || document.pages.length,
          lowConfidencePageNumbers: ocrPages
            .filter((page) => page.confidence < LOW_CONFIDENCE_OCR_THRESHOLD)
            .map((page) => page.pageNumber),
          pages: ocrPages,
          warnings: warningBundle,
        } satisfies OCRQualityReport)
      : undefined;

  return {
    canonicalDocument: {
      id: document.id,
      title: document.title,
      filename: document.filename,
      fileType: document.fileType,
      pageCount: document.pages.length,
      parseMode,
      parseConfidence,
      sourceSpans,
      chunks,
      derivedMarkdown,
      parseQualityReport,
      ocrQualityReport,
      warnings: warningBundle,
    },
    parseQualityReport,
    ocrQualityReport,
  };
}

function preprocessDocuments(documents: UploadedDocument[]): PreprocessOutput {
  const processed = documents.map(preprocessDocument);
  const canonicalDocuments = processed.map((entry) => entry.canonicalDocument);
  const warnings = uniqueWarnings(
    processed.flatMap((entry) => entry.canonicalDocument.warnings.warnings),
  );

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    documents: canonicalDocuments,
    parseQualityReports: processed.map((entry) => entry.parseQualityReport),
    ocrQualityReports: processed.flatMap((entry) =>
      entry.ocrQualityReport ? [entry.ocrQualityReport] : [],
    ),
    warnings: createWarningBundle(warnings),
  };
}

function splitSentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 18);
}

function classifyEvidenceKind(sentence: string) {
  const normalized = sentence.toLowerCase();

  if (normalized.includes("=") || normalized.includes("log")) {
    return "formula" as const;
  }

  if (
    normalized.includes("mistake") ||
    normalized.includes("confuse") ||
    normalized.includes("avoid")
  ) {
    return "trap" as const;
  }

  if (
    normalized.includes("question") ||
    normalized.includes("assess") ||
    normalized.includes("exam")
  ) {
    return "question-pattern" as const;
  }

  if (
    normalized.includes(" is ") ||
    normalized.includes(" are ") ||
    normalized.includes("refers to") ||
    normalized.includes("defined")
  ) {
    return "definition" as const;
  }

  return "fact" as const;
}

function seedPriority(kind: EvidenceItem["kind"], sentence: string) {
  const baseByKind: Record<EvidenceItem["kind"], number> = {
    definition: 78,
    formula: 86,
    fact: 62,
    trap: 82,
    "question-pattern": 68,
  };

  return Math.min(
    100,
    baseByKind[kind] +
      (sentence.length < 120 ? 6 : 0) +
      (sentence.includes("must") ? 5 : 0),
  );
}

function runExtractPass(preprocess: PreprocessOutput): ExtractPassOutput {
  const evidence = preprocess.documents.flatMap((document) =>
    document.chunks.flatMap((chunk) => {
      const spans = chunk.sourceSpanIds
        .map((spanId) => document.sourceSpans.find((span) => span.id === spanId))
        .filter((span): span is NonNullable<typeof span> => Boolean(span));
      const pageNumbers = [...new Set(spans.map((span) => span.pageNumber))];
      const traceRefs = spans.map((span) => span.traceRef);
      const citationCandidates = spans.map((span) =>
        createCitationCandidate(span, chunk.id),
      );

      return splitSentences(chunk.text).map((sentence) => {
        const kind = classifyEvidenceKind(sentence);

        return {
          schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
          evidenceId: createId("evidence"),
          statement: sentence,
          kind,
          prioritySeed: seedPriority(kind, sentence),
          supportConfidence: chunk.confidence,
          pageNumbers,
          examGrounded: kind !== "question-pattern",
          provenance: {
            sourceSpanIds: chunk.sourceSpanIds,
            documentChunkIds: [chunk.id],
            documentIds: [chunk.documentId],
            pageNumbers,
            traceRefs,
            parseMode: document.parseMode,
            isOcrDerived: spans.some((span) => span.kind === "OCR_TEXT"),
          },
          citationCandidates,
        };
      });
    }),
  );

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    evidence,
    warnings: preprocess.warnings,
    providerCalls: [],
    metrics: {
      extractedItems: evidence.length,
    },
  };
}

function getSectionKey(mode: NoteMode, kind: EvidenceItem["kind"]) {
  if (mode === "CRAM") {
    if (kind === "formula") {
      return "must-know-formulas";
    }

    if (kind === "trap") {
      return "high-risk-traps";
    }

    return "pass-this-fast";
  }

  if (mode === "MASTERY") {
    if (kind === "question-pattern") {
      return "likely-question-patterns";
    }

    if (kind === "trap") {
      return "subtle-misses";
    }

    return "core-understanding";
  }

  if (kind === "trap") {
    return "common-mistakes";
  }

  if (kind === "formula") {
    return "working-formulas";
  }

  return "study-core";
}

function createRecallPrompt(statement: string) {
  const trimmed = statement.replace(/[.?!]+$/, "");
  return `Can you restate this from memory: ${trimmed}?`;
}

function scorePriority(mode: NoteMode, item: EvidenceItem) {
  const modeBoosts: Record<NoteMode, Record<EvidenceItem["kind"], number>> = {
    CRAM: {
      definition: 6,
      formula: 10,
      fact: 2,
      trap: 8,
      "question-pattern": 0,
    },
    STANDARD: {
      definition: 5,
      formula: 7,
      fact: 5,
      trap: 7,
      "question-pattern": 1,
    },
    MASTERY: {
      definition: 4,
      formula: 6,
      fact: 7,
      trap: 6,
      "question-pattern": 8,
    },
  };

  return Math.min(
    100,
    item.prioritySeed +
      modeBoosts[mode][item.kind] +
      Math.round(item.supportConfidence * 10),
  );
}

function runPrioritizePass(
  extract: ExtractPassOutput,
  mode: NoteMode,
  examProfile?: ExamProfile,
): PrioritizePassOutput {
  const warnings = [...extract.warnings.warnings];
  let suppressedItems = 0;

  const items = extract.evidence
    .filter((item) => {
      if (item.kind === "question-pattern" && !examProfile?.groundedByEvidence) {
        suppressedItems += 1;
        return false;
      }

      return true;
    })
    .map((item) => ({
      ...item,
      priorityScore: scorePriority(mode, item),
      sectionKey: getSectionKey(mode, item.kind),
      recallPrompt: createRecallPrompt(item.statement),
      priorityReasons: [
        `${mode.toLowerCase()} mode weighting`,
        item.examGrounded ? "grounded evidence retained" : "exam pattern candidate",
      ],
      examProfileInfluenced: item.kind === "question-pattern",
    }))
    .sort((left, right) => right.priorityScore - left.priorityScore)
    .slice(0, mode === "CRAM" ? 8 : mode === "STANDARD" ? 12 : 16);

  if (suppressedItems > 0) {
    warnings.push({
      code: "EXAM_PROFILE_WEAK",
      severity: "INFO",
      scope: "PRIORITIZE",
      passName: "PRIORITIZE",
      message:
        "Exam-pattern advice was suppressed because the selected exam profile is not grounded by uploaded evidence or structured profile data.",
      pageNumbers: [],
      relatedSourceSpanIds: [],
      relatedChunkIds: [],
      relatedNoteItemIds: [],
      metadata: {},
    });
  }

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    items,
    warnings: createWarningBundle(uniqueWarnings(warnings)),
    providerCalls: [],
    metrics: {
      keptItems: items.length,
      suppressedItems,
    },
  };
}

function sectionTitle(sectionKey: string) {
  const titles: Record<string, string> = {
    "pass-this-fast": "Pass This Fast",
    "must-know-formulas": "Must-Know Formulas",
    "high-risk-traps": "High-Risk Traps",
    "study-core": "Study Core",
    "working-formulas": "Working Formulas",
    "common-mistakes": "Common Mistakes",
    "core-understanding": "Core Understanding",
    "subtle-misses": "Subtle Misses",
    "likely-question-patterns": "Likely Question Patterns",
  };

  return titles[sectionKey] ?? sectionKey;
}

function draftClaim(mode: NoteMode, item: PrioritizePassOutput["items"][number]) {
  if (mode === "CRAM") {
    return item.statement.replace(/^Students often /i, "");
  }

  if (mode === "MASTERY" && item.kind === "trap") {
    return `Be careful: ${item.statement.charAt(0).toLowerCase()}${item.statement.slice(1)}`;
  }

  return item.statement;
}

function draftTitle(item: PrioritizePassOutput["items"][number]) {
  const kindTitles: Record<PrioritizePassOutput["items"][number]["kind"], string> = {
    definition: "Key Definition",
    formula: "Formula",
    fact: "Exam Fact",
    trap: "Common Trap",
    "question-pattern": "Question Pattern",
  };

  return kindTitles[item.kind];
}

function toVersionedExamProfile(examProfile?: ExamProfile) {
  if (!examProfile) {
    return undefined;
  }

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    examProfileId: examProfile.examProfileId,
    name: examProfile.name,
    board: examProfile.board,
    qualification: examProfile.qualification,
    subject: examProfile.subject,
    groundedByEvidence: examProfile.groundedByEvidence,
    groundingMode: examProfile.groundingMode,
    commandWords: examProfile.commandWords,
    questionPatterns: examProfile.questionPatterns,
    evidenceSourceSpanIds: examProfile.evidenceSourceSpanIds,
    evidenceDocumentIds: examProfile.evidenceDocumentIds,
    notes: examProfile.notes,
  };
}

function runDraftPass(
  prioritize: PrioritizePassOutput,
  mode: NoteMode,
  examProfile?: ExamProfile,
): DraftPassOutput {
  const grouped = new Map<
    string,
    DraftPassOutput["notePack"]["sections"][number]
  >();

  for (const item of prioritize.items) {
    const existing = grouped.get(item.sectionKey) ?? {
      key: item.sectionKey,
      title: sectionTitle(item.sectionKey),
      items: [],
    };

    existing.items.push({
      itemId: item.evidenceId,
      claim: draftClaim(mode, item),
      kind: item.kind,
      sectionKey: item.sectionKey,
      title: draftTitle(item),
      recallPrompt: item.recallPrompt,
      supportConfidence: item.supportConfidence,
      provenance: item.provenance,
      citationCandidates: item.citationCandidates,
    });

    grouped.set(item.sectionKey, existing);
  }

  const sections = [...grouped.values()];

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    notePack: {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      title: `${mode} Draft Study Notes`,
      mode,
      sections,
      warnings: prioritize.warnings,
      examProfile: toVersionedExamProfile(examProfile),
      sourceDocumentIds: [
        ...new Set(
          prioritize.items.flatMap((item) => item.provenance.documentIds),
        ),
      ],
    },
    providerCalls: [],
    metrics: {
      sectionCount: sections.length,
      draftedItems: sections.reduce(
        (total, section) => total + section.items.length,
        0,
      ),
    },
  };
}

function weakenClaim(claim: string) {
  if (claim.toLowerCase().startsWith("source may indicate")) {
    return claim;
  }

  return `Source may indicate: ${claim.charAt(0).toLowerCase()}${claim.slice(1)}`;
}

function runVerifyPass(
  preprocess: PreprocessOutput,
  draft: DraftPassOutput,
  mode: NoteMode,
): VerifyPassOutput {
  const spanLookup = new Map(
    preprocess.documents.flatMap((document) =>
      document.sourceSpans.map((span) => [span.id, span] as const),
    ),
  );

  const warnings = [...draft.notePack.warnings.warnings];
  const cleanupLog: VerifyPassOutput["notePack"]["cleanupLog"] = [];
  let supportedClaims = 0;
  let partiallySupportedClaims = 0;
  let weakOcrClaims = 0;
  let weakenedClaims = 0;
  const simplifiedClaims = 0;
  let removedClaims = 0;
  let unsupportedClaims = 0;

  const sections = draft.notePack.sections
    .map((section) => {
      const items = section.items
        .map((item) => {
          const spans = item.provenance.sourceSpanIds
            .map((spanId) => spanLookup.get(spanId))
            .filter((span): span is NonNullable<typeof span> => Boolean(span));

          if (spans.length === 0) {
            removedClaims += 1;
            unsupportedClaims += 1;
            cleanupLog.push({
              itemId: item.itemId,
              action: "REMOVED",
              classification: "UNSUPPORTED_REMOVED",
              reason: "No valid SourceSpan remained for this drafted claim.",
              originalClaim: item.claim,
            });
            warnings.push({
              code: "UNSUPPORTED_CLAIM",
              severity: "CRITICAL",
              scope: "VERIFY",
              passName: "VERIFY",
              message: `A drafted note item in "${section.title}" was removed because it had no valid source span.`,
              pageNumbers: [],
              relatedSourceSpanIds: item.provenance.sourceSpanIds,
              relatedChunkIds: item.provenance.documentChunkIds,
              relatedNoteItemIds: [item.itemId],
              metadata: {},
            });
            return null;
          }

          const lowestConfidence = Math.min(...spans.map((span) => span.confidence));
          const hasOcrSupport = spans.some((span) => span.kind === "OCR_TEXT");
          const claimClassification: VerifyPassOutput["notePack"]["sections"][number]["items"][number]["claimClassification"] =
            hasOcrSupport && lowestConfidence < LOW_CONFIDENCE_OCR_THRESHOLD
              ? "WEAK_OCR_SUPPORTED"
              : lowestConfidence < 0.85
                ? "PARTIALLY_SUPPORTED"
                : "SUPPORTED";
          const cleanupActions: VerifyPassOutput["notePack"]["sections"][number]["items"][number]["cleanupActions"] =
            claimClassification === "WEAK_OCR_SUPPORTED" ? ["WEAKENED"] : [];
          const claim =
            claimClassification === "WEAK_OCR_SUPPORTED"
              ? weakenClaim(item.claim)
              : item.claim;

          if (claim !== item.claim) {
            weakenedClaims += 1;
            cleanupLog.push({
              itemId: item.itemId,
              action: "WEAKENED",
              classification: claimClassification,
              reason: "Low-confidence OCR evidence requires cautious wording.",
              originalClaim: item.claim,
              finalClaim: claim,
            });
          }

          if (claimClassification === "SUPPORTED") {
            supportedClaims += 1;
          }

          if (claimClassification === "PARTIALLY_SUPPORTED") {
            partiallySupportedClaims += 1;
          }

          if (claimClassification === "WEAK_OCR_SUPPORTED") {
            weakOcrClaims += 1;
          }

          return {
            itemId: item.itemId,
            title: item.title,
            claim,
            kind: item.kind,
            recallPrompt: item.recallPrompt,
            supportConfidence: lowestConfidence,
            provenance: item.provenance,
            citations: spans.map((span) =>
              createCitationCandidate(
                span,
                item.provenance.documentChunkIds[0] ?? createId("chunk"),
              ),
            ),
            claimClassification,
            cleanupActions,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      return {
        key: section.key,
        title: section.title,
        items,
      };
    })
    .filter((section) => section.items.length > 0);

  const warningBundle = createWarningBundle(uniqueWarnings(warnings));

  return {
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    notePack: {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      title: `${mode} Verified Study Notes`,
      mode,
      sections,
      warnings: warningBundle,
      cleanupLog,
    },
    providerCalls: [],
    metrics: {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      verifiedClaims:
        supportedClaims + partiallySupportedClaims + weakOcrClaims,
      supportedClaims,
      partiallySupportedClaims,
      weakOcrClaims,
      weakenedClaims,
      simplifiedClaims,
      removedClaims,
      unsupportedClaims,
    },
  };
}

export function runNoteGenerationPipeline(input: NoteJobRequest) {
  const parsedInput = noteJobRequestSchema.parse(input);
  const totalPages = parsedInput.documents.reduce(
    (total, document) => total + document.pages.length,
    0,
  );
  const usage = evaluatePlanAllowance({
    planCode: parsedInput.planCode as PlanCode,
    pageCount: totalPages,
    jobsUsedThisMonth: parsedInput.jobsUsedThisMonth,
  });

  const preprocess = preprocessDocuments(parsedInput.documents);
  const extract = runExtractPass(preprocess);
  const prioritize = runPrioritizePass(
    extract,
    parsedInput.mode,
    parsedInput.examProfile,
  );
  const draft = runDraftPass(
    prioritize,
    parsedInput.mode,
    parsedInput.examProfile,
  );
  const verify = runVerifyPass(preprocess, draft, parsedInput.mode);
  const markdown = renderVerifiedNotePackMarkdown(verify);

  const inspectablePassRuns = [
    {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      passName: PASS_NAMES[0],
      inputSummary: `${preprocess.documents.length} canonical documents`,
      outputSummary: `${extract.metrics.extractedItems} grounded evidence items`,
      metrics: {
        extractedItems: extract.metrics.extractedItems,
      },
    },
    {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      passName: PASS_NAMES[1],
      inputSummary: `${extract.metrics.extractedItems} evidence items`,
      outputSummary: `${prioritize.metrics.keptItems} prioritized note candidates`,
      metrics: {
        keptItems: prioritize.metrics.keptItems,
        suppressedItems: prioritize.metrics.suppressedItems,
      },
    },
    {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      passName: PASS_NAMES[2],
      inputSummary: `${prioritize.metrics.keptItems} prioritized items`,
      outputSummary: `${draft.metrics.draftedItems} drafted claims across ${draft.metrics.sectionCount} sections`,
      metrics: {
        sectionCount: draft.metrics.sectionCount,
        draftedItems: draft.metrics.draftedItems,
      },
    },
    {
      schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
      passName: PASS_NAMES[3],
      inputSummary: `${draft.metrics.draftedItems} drafted claims`,
      outputSummary: `${verify.metrics.verifiedClaims} verified claims`,
      metrics: {
        verifiedClaims: verify.metrics.verifiedClaims,
        weakenedClaims: verify.metrics.weakenedClaims,
        removedClaims: verify.metrics.removedClaims,
      },
    },
  ];

  return noteJobResponseSchema.parse({
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    usage,
    preprocess,
    extract,
    prioritize,
    draft,
    verify,
    inspectablePassRuns,
    markdown,
  });
}
