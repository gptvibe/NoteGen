import type {
  OCRBlockType,
  ParseMode,
  WarningCode,
  WarningSeverity,
} from "@prisma/client";

export type ParsedWarning = {
  code: WarningCode;
  severity: WarningSeverity;
  message: string;
  pageNumbers: number[];
  relatedSpanIds: string[];
};

export type ParsedOCRBlock = {
  id: string;
  pageNumber: number;
  blockType: OCRBlockType;
  rawText?: string;
  text: string;
  confidence: number;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
    unit: "PIXEL";
  };
};

export type ParsedOCRPage = {
  id: string;
  pageNumber: number;
  confidence: number;
  rawText?: string;
  cleanText: string;
  text: string;
  qualityScore: number;
  warningFlags: string[];
  blocks: ParsedOCRBlock[];
};

export type ParsedOCRRun = {
  id: string;
  engine: string;
  qualityScore: number;
  averageConfidence: number;
  pages: ParsedOCRPage[];
  metadata: Record<string, unknown>;
};

export type ParsedSourceSpan = {
  id: string;
  traceRef: string;
  pageNumber: number;
  startOffset: number;
  endOffset: number;
  text: string;
  confidence: number;
  kind: "NATIVE_TEXT" | "OCR_TEXT";
  visualRisk: boolean;
  ocrPageId?: string;
  ocrBlockId?: string;
  headingPath: string[];
};

export type ParsedChunk = {
  id: string;
  chunkIndex: number;
  headingPath: string[];
  text: string;
  startPage: number;
  endPage: number;
  confidence: number;
  parseQualityScore: number;
  coverageScore: number;
  sourceSpanIds: string[];
  tags: string[];
};

export type ParsedDocumentResult = {
  parseMode: ParseMode;
  pageCount: number;
  parseConfidence: number;
  parseQualityScore: number;
  coverageScore: number;
  derivedMarkdown: string;
  sourceFingerprint: string;
  sourceSpans: ParsedSourceSpan[];
  chunks: ParsedChunk[];
  warnings: ParsedWarning[];
  ocrRun?: ParsedOCRRun;
  metrics: Record<string, number | string | boolean>;
};
