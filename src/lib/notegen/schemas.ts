import { z } from "zod";

import {
  NOTEGEN_RUNTIME_SCHEMA_VERSION,
  citationPayloadSchema,
  createWarningBundle,
  draftNotePackSchema,
  evidenceKindSchema,
  examProfilePayloadSchema,
  extractedEvidenceSchema,
  fileTypeSchema,
  noteModeSchema,
  notePassNameSchema,
  parseModeSchema,
  parseQualityReportSchema,
  prioritizedEvidenceSchema,
  providerCallMetricsSchema,
  runtimeWarningSchema,
  sourceSpanKindSchema,
  verificationMetricsSchema,
  verifiedNotePackSchema,
  warningBundleSchema,
  type CitationPayload,
  type DraftNotePack,
  type ExamProfilePayload,
  type ExtractedEvidence,
  type NoteMode,
  type OCRQualityReport,
  type ParseQualityReport,
  type PrioritizedEvidence,
  type ProviderCallMetrics,
  type RuntimeWarning,
  type VerificationMetrics,
  type VerifiedNotePack,
  ocrQualityReportSchema,
} from "@/lib/shared/schemas/notegen-runtime";

export {
  NOTEGEN_RUNTIME_SCHEMA_VERSION,
  citationPayloadSchema,
  createWarningBundle,
  draftNotePackSchema,
  evidenceKindSchema,
  examProfilePayloadSchema,
  extractedEvidenceSchema,
  fileTypeSchema,
  noteModeSchema,
  notePassNameSchema,
  parseModeSchema,
  parseQualityReportSchema,
  prioritizedEvidenceSchema,
  providerCallMetricsSchema,
  runtimeWarningSchema,
  verificationMetricsSchema,
  verifiedNotePackSchema,
  warningBundleSchema,
  ocrQualityReportSchema,
};

export const warningSchema = runtimeWarningSchema;
export const sourceSpanSchema = z.object({
  id: z.string(),
  traceRef: z.string().min(1),
  documentId: z.string(),
  ocrPageId: z.string().optional(),
  ocrBlockId: z.string().optional(),
  pageNumber: z.number().int().positive(),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().positive(),
  text: z.string().min(1),
  confidence: z.number().min(0).max(1),
  kind: sourceSpanKindSchema,
  visualRisk: z.boolean().default(false),
});

export const documentChunkSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  chunkIndex: z.number().int().nonnegative(),
  text: z.string().min(1),
  headingPath: z.array(z.string()).default([]),
  startPage: z.number().int().positive(),
  endPage: z.number().int().positive(),
  confidence: z.number().min(0).max(1),
  sourceSpanIds: z.array(z.string()).min(1),
  tags: z.array(z.string()).default([]),
});

export const canonicalDocumentSchema = z.object({
  id: z.string(),
  title: z.string(),
  filename: z.string(),
  fileType: fileTypeSchema,
  pageCount: z.number().int().positive(),
  parseMode: parseModeSchema,
  parseConfidence: z.number().min(0).max(1),
  sourceSpans: z.array(sourceSpanSchema),
  chunks: z.array(documentChunkSchema),
  derivedMarkdown: z.string(),
  parseQualityReport: parseQualityReportSchema,
  ocrQualityReport: ocrQualityReportSchema.optional(),
  warnings: warningBundleSchema,
});

export const uploadedPageSchema = z.object({
  pageNumber: z.number().int().positive(),
  text: z.string().default(""),
  ocrText: z.string().optional(),
  confidence: z.number().min(0).max(1).default(1),
  visuallyDependent: z.boolean().default(false),
  formulaHeavy: z.boolean().default(false),
  tableLossRisk: z.boolean().default(false),
  incomplete: z.boolean().default(false),
});

export const uploadedDocumentSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  filename: z.string().min(1),
  fileType: fileTypeSchema,
  mimeType: z.string().min(1),
  pages: z.array(uploadedPageSchema).min(1),
  parseHints: z
    .object({
      pdfHasTextLayer: z.boolean().optional(),
      visuallyDependentPages: z.array(z.number().int().positive()).default([]),
      formulaHeavyPages: z.array(z.number().int().positive()).default([]),
      tableLossRiskPages: z.array(z.number().int().positive()).default([]),
      incompletePages: z.array(z.number().int().positive()).default([]),
    })
    .default(() => ({
      visuallyDependentPages: [],
      formulaHeavyPages: [],
      tableLossRiskPages: [],
      incompletePages: [],
    })),
});

export const examProfileSchema = examProfilePayloadSchema.omit({
  schemaVersion: true,
});

export const noteJobRequestSchema = z.object({
  workspaceId: z.string().optional(),
  mode: noteModeSchema,
  planCode: z.enum(["FREE", "STUDENT", "STUDENT_PRO", "TEACHER"]).default("FREE"),
  jobsUsedThisMonth: z.number().int().nonnegative().default(0),
  examProfile: examProfileSchema.optional(),
  documents: z.array(uploadedDocumentSchema).min(1),
});

export const preprocessOutputSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  documents: z.array(canonicalDocumentSchema).min(1),
  parseQualityReports: z.array(parseQualityReportSchema),
  ocrQualityReports: z.array(ocrQualityReportSchema),
  warnings: warningBundleSchema,
});

export const extractPassOutputSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  evidence: z.array(extractedEvidenceSchema),
  warnings: warningBundleSchema,
  providerCalls: z.array(providerCallMetricsSchema).default([]),
  metrics: z.object({
    extractedItems: z.number().int().nonnegative(),
  }),
});

export const prioritizePassOutputSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  items: z.array(prioritizedEvidenceSchema),
  warnings: warningBundleSchema,
  providerCalls: z.array(providerCallMetricsSchema).default([]),
  metrics: z.object({
    keptItems: z.number().int().nonnegative(),
    suppressedItems: z.number().int().nonnegative(),
  }),
});

export const draftPassOutputSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  notePack: draftNotePackSchema,
  providerCalls: z.array(providerCallMetricsSchema).default([]),
  metrics: z.object({
    sectionCount: z.number().int().nonnegative(),
    draftedItems: z.number().int().nonnegative(),
  }),
});

export const verifyPassOutputSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  notePack: verifiedNotePackSchema,
  providerCalls: z.array(providerCallMetricsSchema).default([]),
  metrics: verificationMetricsSchema,
});

export const inspectablePassRunSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  passName: notePassNameSchema,
  inputSummary: z.string(),
  outputSummary: z.string(),
  metrics: z.record(z.string(), z.number()),
});

export const noteJobResponseSchema = z.object({
  schemaVersion: z.literal(NOTEGEN_RUNTIME_SCHEMA_VERSION),
  usage: z.object({
    allowed: z.boolean(),
    credits: z.number().int().positive(),
    reason: z.string().nullable(),
  }),
  preprocess: preprocessOutputSchema,
  extract: extractPassOutputSchema,
  prioritize: prioritizePassOutputSchema,
  draft: draftPassOutputSchema,
  verify: verifyPassOutputSchema,
  inspectablePassRuns: z.array(inspectablePassRunSchema),
  markdown: z.string(),
});

export type WarningRecord = RuntimeWarning;
export type CitationCandidate = CitationPayload;
export type UploadedDocument = z.infer<typeof uploadedDocumentSchema>;
export type UploadedPage = z.infer<typeof uploadedPageSchema>;
export type ExamProfile = z.infer<typeof examProfileSchema>;
export type CanonicalDocument = z.infer<typeof canonicalDocumentSchema>;
export type PreprocessOutput = z.infer<typeof preprocessOutputSchema>;
export type EvidenceItem = ExtractedEvidence;
export type ExtractPassOutput = z.infer<typeof extractPassOutputSchema>;
export type PrioritizePassOutput = z.infer<typeof prioritizePassOutputSchema>;
export type DraftPassOutput = z.infer<typeof draftPassOutputSchema>;
export type VerifyPassOutput = z.infer<typeof verifyPassOutputSchema>;
export type NoteJobRequest = z.infer<typeof noteJobRequestSchema>;
export type NoteJobResponse = z.infer<typeof noteJobResponseSchema>;
export type {
  CitationPayload,
  DraftNotePack,
  ExamProfilePayload,
  ExtractedEvidence,
  NoteMode,
  OCRQualityReport,
  ParseQualityReport,
  PrioritizedEvidence,
  ProviderCallMetrics,
  VerificationMetrics,
  VerifiedNotePack,
};

export function versionedWarningBundle(warnings: RuntimeWarning[]) {
  return createWarningBundle(warnings);
}
