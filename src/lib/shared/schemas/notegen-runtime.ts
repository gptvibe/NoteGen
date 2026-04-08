import { z } from "zod";

import {
  APP_DOCUMENT_FILE_TYPES,
  APP_NOTE_MODES,
  APP_NOTE_PASS_NAMES,
} from "@/lib/shared/contracts";

export const NOTEGEN_RUNTIME_SCHEMA_VERSION = "notegen.runtime.v1" as const;

const schemaVersionShape = {
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
};

const positiveIntArraySchema = z.array(z.number().int().positive());

export const noteModeSchema = z.enum(APP_NOTE_MODES);
export const notePassNameSchema = z.enum(APP_NOTE_PASS_NAMES);
export const fileTypeSchema = z.enum(APP_DOCUMENT_FILE_TYPES);
export const parseModeSchema = z.enum(["PDF_TEXT", "PDF_SCANNED", "DOCX_NATIVE"]);
export const sourceSpanKindSchema = z.enum(["NATIVE_TEXT", "OCR_TEXT"]);
export const warningSeveritySchema = z.enum(["INFO", "CAUTION", "CRITICAL"]);
export const warningCodeSchema = z.enum([
  "PARSE_WEAK",
  "OCR_REQUIRED",
  "OCR_WEAK",
  "VISUAL_LOSS",
  "FORMULA_HEAVY",
  "TABLE_LOSS",
  "INCOMPLETE_PARSE",
  "EXAM_PROFILE_WEAK",
  "UNSUPPORTED_CLAIM",
  "DIAGRAM_HEAVY",
  "MULTI_COLUMN_ORDER",
  "HANDWRITING_NOISE",
  "DOCX_VISUAL_LOSS",
]);
export const evidenceKindSchema = z.enum([
  "definition",
  "formula",
  "fact",
  "trap",
  "question-pattern",
]);
export const citationStrengthSchema = z.enum(["STRONG", "PARTIAL", "WEAK"]);
export const claimClassificationSchema = z.enum([
  "SUPPORTED",
  "PARTIALLY_SUPPORTED",
  "WEAK_OCR_SUPPORTED",
  "UNSUPPORTED_REMOVED",
]);
export const cleanupActionSchema = z.enum(["SIMPLIFIED", "WEAKENED", "REMOVED"]);
export const ocrBlockTypeSchema = z.enum([
  "HEADING",
  "PARAGRAPH",
  "TABLE",
  "LIST",
  "UNKNOWN",
]);
export const examProfileGroundingSchema = z.enum([
  "NONE",
  "STRUCTURED_PROFILE",
  "UPLOADED_ASSET",
  "HYBRID",
]);
export const providerOperationSchema = z.enum([
  "PREPROCESS",
  "OCR",
  "EXTRACT",
  "PRIORITIZE",
  "DRAFT",
  "VERIFY",
  "SYSTEM",
]);

export const boundingBoxSchema = z.object({
  x: z.number().nonnegative(),
  y: z.number().nonnegative(),
  width: z.number().positive(),
  height: z.number().positive(),
  unit: z.enum(["PIXEL", "NORMALIZED"]).default("PIXEL"),
});

export const provenancePayloadSchema = z.object({
  sourceSpanIds: z.array(z.string()).min(1),
  documentChunkIds: z.array(z.string()).default([]),
  documentIds: z.array(z.string()).min(1),
  pageNumbers: positiveIntArraySchema.min(1),
  traceRefs: z.array(z.string()).default([]),
  parseMode: parseModeSchema.optional(),
  isOcrDerived: z.boolean().default(false),
});

export const runtimeWarningSchema = z.object({
  id: z.string().optional(),
  code: warningCodeSchema,
  severity: warningSeveritySchema,
  message: z.string().min(1),
  scope: z
    .enum([
      "PREPROCESS",
      "EXTRACT",
      "PRIORITIZE",
      "DRAFT",
      "VERIFY",
      "BILLING",
      "SYSTEM",
    ])
    .default("PREPROCESS"),
  passName: notePassNameSchema.optional(),
  documentId: z.string().optional(),
  pageNumbers: positiveIntArraySchema.default([]),
  relatedSourceSpanIds: z.array(z.string()).default([]),
  relatedChunkIds: z.array(z.string()).default([]),
  relatedNoteItemIds: z.array(z.string()).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const warningSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  infoCount: z.number().int().nonnegative(),
  cautionCount: z.number().int().nonnegative(),
  criticalCount: z.number().int().nonnegative(),
});

export const warningBundleSchema = z.object({
  ...schemaVersionShape,
  warnings: z.array(runtimeWarningSchema).default([]),
  summary: warningSummarySchema,
});

export const citationPayloadSchema = z.object({
  ...schemaVersionShape,
  citationId: z.string().optional(),
  sourceSpanId: z.string(),
  documentId: z.string(),
  documentChunkId: z.string().optional(),
  traceRef: z.string().optional(),
  pageNumber: z.number().int().positive(),
  startOffset: z.number().int().nonnegative().optional(),
  endOffset: z.number().int().positive().optional(),
  snippet: z.string().min(1),
  strength: citationStrengthSchema,
  supportConfidence: z.number().min(0).max(1),
  isOcrDerived: z.boolean().default(false),
  ocrConfidence: z.number().min(0).max(1).optional(),
  boundingBox: boundingBoxSchema.optional(),
});

export const ocrBlockPayloadSchema = z.object({
  ...schemaVersionShape,
  blockId: z.string(),
  pageNumber: z.number().int().positive(),
  blockType: ocrBlockTypeSchema,
  text: z.string().default(""),
  confidence: z.number().min(0).max(1),
  readingOrder: z.number().int().nonnegative().optional(),
  boundingBox: boundingBoxSchema.optional(),
  sourceSpanIds: z.array(z.string()).default([]),
  traceRef: z.string().optional(),
});

export const ocrPagePayloadSchema = z.object({
  ...schemaVersionShape,
  pageNumber: z.number().int().positive(),
  confidence: z.number().min(0).max(1),
  text: z.string().default(""),
  blockCount: z.number().int().nonnegative(),
  blocks: z.array(ocrBlockPayloadSchema),
  visuallyDependent: z.boolean().default(false),
  formulaHeavy: z.boolean().default(false),
  tableLossRisk: z.boolean().default(false),
  incomplete: z.boolean().default(false),
});

export const parseQualityReportSchema = z.object({
  ...schemaVersionShape,
  documentId: z.string(),
  fileType: fileTypeSchema,
  parseMode: parseModeSchema,
  pageCount: z.number().int().positive(),
  overallConfidence: z.number().min(0).max(1),
  textLayerDetected: z.boolean().optional(),
  ocrRequired: z.boolean(),
  ocrApplied: z.boolean(),
  weakPageNumbers: positiveIntArraySchema.default([]),
  visuallyDependentPages: positiveIntArraySchema.default([]),
  formulaHeavyPages: positiveIntArraySchema.default([]),
  tableLossRiskPages: positiveIntArraySchema.default([]),
  incompletePages: positiveIntArraySchema.default([]),
  warnings: warningBundleSchema,
});

export const ocrQualityReportSchema = z.object({
  ...schemaVersionShape,
  documentId: z.string(),
  ocrRunId: z.string().optional(),
  engine: z.string().min(1),
  overallConfidence: z.number().min(0).max(1),
  lowConfidenceThreshold: z.number().min(0).max(1).default(0.72),
  pageCount: z.number().int().positive(),
  lowConfidencePageNumbers: positiveIntArraySchema.default([]),
  pages: z.array(ocrPagePayloadSchema).min(1),
  warnings: warningBundleSchema,
});

export const providerCallMetricsSchema = z.object({
  ...schemaVersionShape,
  providerName: z.string().min(1),
  adapterKey: z.string().min(1),
  model: z.string().min(1),
  operation: providerOperationSchema,
  requestId: z.string().optional(),
  attempt: z.number().int().positive().default(1),
  latencyMs: z.number().nonnegative(),
  inputTokens: z.number().int().nonnegative().optional(),
  outputTokens: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
  usedStructuredOutput: z.boolean().default(false),
  usedReasoningControls: z.boolean().default(false),
  cacheHit: z.boolean().default(false),
  successful: z.boolean().default(true),
  failureCode: z.string().optional(),
});

export const examProfilePayloadSchema = z.object({
  ...schemaVersionShape,
  examProfileId: z.string().optional(),
  name: z.string().min(1),
  board: z.string().optional(),
  qualification: z.string().optional(),
  subject: z.string().optional(),
  groundedByEvidence: z.boolean().default(false),
  groundingMode: examProfileGroundingSchema.default("NONE"),
  commandWords: z.array(z.string()).default([]),
  questionPatterns: z.array(z.string()).default([]),
  evidenceSourceSpanIds: z.array(z.string()).default([]),
  evidenceDocumentIds: z.array(z.string()).default([]),
  notes: z.string().optional(),
});

export const extractedEvidenceSchema = z.object({
  ...schemaVersionShape,
  evidenceId: z.string(),
  statement: z.string().min(1),
  kind: evidenceKindSchema,
  prioritySeed: z.number().min(0).max(100),
  supportConfidence: z.number().min(0).max(1),
  pageNumbers: positiveIntArraySchema.min(1),
  examGrounded: z.boolean(),
  provenance: provenancePayloadSchema,
  citationCandidates: z.array(citationPayloadSchema).min(1),
});

export const prioritizedEvidenceSchema = extractedEvidenceSchema.extend({
  priorityScore: z.number().min(0).max(100),
  sectionKey: z.string().min(1),
  recallPrompt: z.string().min(1),
  priorityReasons: z.array(z.string()).default([]),
  examProfileInfluenced: z.boolean().default(false),
});

export const draftNoteItemSchema = z.object({
  itemId: z.string(),
  claim: z.string().min(1),
  kind: evidenceKindSchema,
  sectionKey: z.string().min(1),
  title: z.string().min(1),
  recallPrompt: z.string().min(1),
  supportConfidence: z.number().min(0).max(1),
  provenance: provenancePayloadSchema,
  citationCandidates: z.array(citationPayloadSchema).min(1),
});

export const draftNoteSectionSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  items: z.array(draftNoteItemSchema),
});

export const draftNotePackSchema = z.object({
  ...schemaVersionShape,
  title: z.string().min(1),
  mode: noteModeSchema,
  sections: z.array(draftNoteSectionSchema),
  warnings: warningBundleSchema,
  examProfile: examProfilePayloadSchema.optional(),
  sourceDocumentIds: z.array(z.string()).default([]),
});

export const claimCleanupRecordSchema = z.object({
  itemId: z.string(),
  action: cleanupActionSchema,
  classification: claimClassificationSchema,
  reason: z.string().min(1),
  originalClaim: z.string().min(1),
  finalClaim: z.string().optional(),
});

export const verifiedNoteItemSchema = z.object({
  itemId: z.string(),
  title: z.string().min(1),
  claim: z.string().min(1),
  kind: evidenceKindSchema,
  recallPrompt: z.string().min(1),
  supportConfidence: z.number().min(0).max(1),
  provenance: provenancePayloadSchema,
  citations: z.array(citationPayloadSchema).min(1),
  claimClassification: claimClassificationSchema,
  cleanupActions: z.array(cleanupActionSchema).default([]),
});

export const verifiedNoteSectionSchema = z.object({
  key: z.string().min(1),
  title: z.string().min(1),
  items: z.array(verifiedNoteItemSchema),
});

export const verificationMetricsSchema = z.object({
  ...schemaVersionShape,
  verifiedClaims: z.number().int().nonnegative(),
  supportedClaims: z.number().int().nonnegative(),
  partiallySupportedClaims: z.number().int().nonnegative(),
  weakOcrClaims: z.number().int().nonnegative(),
  weakenedClaims: z.number().int().nonnegative(),
  simplifiedClaims: z.number().int().nonnegative(),
  removedClaims: z.number().int().nonnegative(),
  unsupportedClaims: z.number().int().nonnegative(),
});

export const verifiedNotePackSchema = z.object({
  ...schemaVersionShape,
  title: z.string().min(1),
  mode: noteModeSchema,
  sections: z.array(verifiedNoteSectionSchema),
  warnings: warningBundleSchema,
  cleanupLog: z.array(claimCleanupRecordSchema).default([]),
});

export function createWarningBundle(warnings: RuntimeWarning[]) {
  const infoCount = warnings.filter((warning) => warning.severity === "INFO").length;
  const cautionCount = warnings.filter(
    (warning) => warning.severity === "CAUTION",
  ).length;
  const criticalCount = warnings.filter(
    (warning) => warning.severity === "CRITICAL",
  ).length;

  return warningBundleSchema.parse({
    schemaVersion: NOTEGEN_RUNTIME_SCHEMA_VERSION,
    warnings,
    summary: {
      total: warnings.length,
      infoCount,
      cautionCount,
      criticalCount,
    },
  });
}

export type NoteMode = z.infer<typeof noteModeSchema>;
export type NotePassName = z.infer<typeof notePassNameSchema>;
export type FileType = z.infer<typeof fileTypeSchema>;
export type ParseMode = z.infer<typeof parseModeSchema>;
export type SourceSpanKind = z.infer<typeof sourceSpanKindSchema>;
export type WarningSeverity = z.infer<typeof warningSeveritySchema>;
export type WarningCode = z.infer<typeof warningCodeSchema>;
export type EvidenceKind = z.infer<typeof evidenceKindSchema>;
export type CitationStrength = z.infer<typeof citationStrengthSchema>;
export type ClaimClassification = z.infer<typeof claimClassificationSchema>;
export type CleanupAction = z.infer<typeof cleanupActionSchema>;
export type OCRBlockType = z.infer<typeof ocrBlockTypeSchema>;
export type RuntimeWarning = z.infer<typeof runtimeWarningSchema>;
export type WarningBundle = z.infer<typeof warningBundleSchema>;
export type CitationPayload = z.infer<typeof citationPayloadSchema>;
export type ProvenancePayload = z.infer<typeof provenancePayloadSchema>;
export type OCRBlockPayload = z.infer<typeof ocrBlockPayloadSchema>;
export type OCRPagePayload = z.infer<typeof ocrPagePayloadSchema>;
export type ParseQualityReport = z.infer<typeof parseQualityReportSchema>;
export type OCRQualityReport = z.infer<typeof ocrQualityReportSchema>;
export type ProviderCallMetrics = z.infer<typeof providerCallMetricsSchema>;
export type ExamProfilePayload = z.infer<typeof examProfilePayloadSchema>;
export type ExtractedEvidence = z.infer<typeof extractedEvidenceSchema>;
export type PrioritizedEvidence = z.infer<typeof prioritizedEvidenceSchema>;
export type DraftNoteItem = z.infer<typeof draftNoteItemSchema>;
export type DraftNoteSection = z.infer<typeof draftNoteSectionSchema>;
export type DraftNotePack = z.infer<typeof draftNotePackSchema>;
export type ClaimCleanupRecord = z.infer<typeof claimCleanupRecordSchema>;
export type VerifiedNoteItem = z.infer<typeof verifiedNoteItemSchema>;
export type VerifiedNoteSection = z.infer<typeof verifiedNoteSectionSchema>;
export type VerificationMetrics = z.infer<typeof verificationMetricsSchema>;
export type VerifiedNotePack = z.infer<typeof verifiedNotePackSchema>;
