# NoteGen Schema Contracts

## Purpose

This document defines the shared runtime schema strategy for NoteGen. These Zod schemas are the contract surface between:

- API routes
- background workers
- provider adapters
- persistence layers
- UI views
- tests and fixtures

The goal is to keep preprocessing, OCR, and the 4-pass note pipeline on one typed contract instead of allowing each layer to invent its own JSON shape.

## Source Of Truth

The shared runtime contracts live in:

- [src/lib/shared/schemas/notegen-runtime.ts](C:/Users/fungk/Desktop/GitHub/NoteGen/src/lib/shared/schemas/notegen-runtime.ts)

The NoteGen pipeline wrapper schemas live in:

- [src/lib/notegen/schemas.ts](C:/Users/fungk/Desktop/GitHub/NoteGen/src/lib/notegen/schemas.ts)

`src/lib/shared/schemas/notegen-runtime.ts` is the source of truth for reusable payloads such as OCR pages, citations, evidence items, draft packs, verified packs, warnings, verification metrics, and exam profile payloads.

## Versioning Strategy

Every top-level shared runtime payload includes:

- `schemaVersion`

Current version:

- `notegen.runtime.v1`

Rules:

- breaking changes must create a new version constant and new migration path
- additive optional fields may stay within the same version
- persistence layers should store the payload together with its `schemaVersion`
- workers and API routes must validate inbound and outbound payloads at the boundary

## Core Design Principles

- schemas must align with the Prisma model language: `SourceSpan`, `DocumentChunk`, `OCRPage`, `OCRBlock`, `ExamProfile`, `Citation`, `Warning`
- all important note items must carry provenance or citations
- final user-visible notes must only use verified payloads
- OCR confidence must remain available after preprocessing
- warnings are first-class structured artifacts, not log strings
- verification must be able to explain how claims were weakened or removed

## Shared Payload Families

### Preprocessing And OCR

- `ParseQualityReport`
- `OCRQualityReport`
- `OCRPagePayload`
- `OCRBlockPayload`
- `WarningBundle`

These payloads preserve:

- parse mode
- OCR use
- page confidence
- visual-loss risk
- formula-heavy risk
- table-loss risk
- incomplete extraction
- block-level text and optional bounding boxes

### Provenance And Citation

- `CitationPayload`
- `provenancePayloadSchema`

These payloads preserve:

- `SourceSpan` linkage
- `DocumentChunk` linkage
- document IDs
- page numbers
- stable `traceRef` values
- OCR-derived status

This allows every stage to keep traceability intact from extraction through final verification.

### 4-Pass Runtime Objects

- `ExtractedEvidence`
- `PrioritizedEvidence`
- `DraftNotePack`
- `VerifiedNotePack`
- `VerificationMetrics`

Pass expectations:

1. `ExtractedEvidence` holds grounded statements plus provenance and citation candidates.
2. `PrioritizedEvidence` adds mode-aware scoring, section routing, and recall prompts.
3. `DraftNotePack` keeps the note structure while preserving provenance and citation candidates on every item.
4. `VerifiedNotePack` contains only user-safe final items, with claim classification and cleanup metadata.

## Verification Contract

`VerifiedNotePack` and `VerificationMetrics` together must support:

- supported claims
- partially supported claims
- weak-OCR-supported claims
- removed unsupported claims
- cleanup actions such as `WEAKENED`, `SIMPLIFIED`, and `REMOVED`

This is how the system proves that final notes came from Pass 4 instead of a draft-only output.

## Warning Contract

Warnings are stored as `WarningBundle`, not as plain arrays alone.

Each warning can link to:

- `documentId`
- page numbers
- related `SourceSpan` IDs
- related `DocumentChunk` IDs
- related note item IDs

This makes warnings reusable in:

- job inspection UIs
- final note trust banners
- admin debugging
- persisted pass artifacts

## Provider Contract

`ProviderCallMetrics` is intentionally shared so every provider adapter can emit a consistent record for:

- operation type
- provider name
- adapter key
- model
- latency
- tokens when available
- structured-output use
- reasoning-control use
- success or failure status

This supports observability without coupling the runtime contract to any single provider.

## Exam Profile Contract

`ExamProfilePayload` exists separately from the DB model so workers and UI can exchange a normalized exam-profile shape that includes:

- identity fields
- grounding mode
- command words
- question patterns
- evidence linkage when exam-specific behavior is grounded

This keeps exam-aware output honest: board-specific or exam-pattern content should only appear when the payload says it is grounded.

## Persistence Guidance

Recommended storage pattern:

- relational tables keep canonical entities and workflow status
- pass artifacts store validated JSON payloads using these schemas
- large artifacts may move to object storage, but the JSON shape stays the same

Suggested mappings:

- `ParseQualityReport` and `OCRQualityReport` into `ParsingJob` and `OCRRun` artifacts
- pass-level evidence and note packs into `NotePassRun.inputJson` and `NotePassRun.outputJson`
- final verified notes into `NotePack`, `NoteSection`, `Citation`, and `Warning`

## Testing Strategy

Validation tests for sample payloads live in:

- [src/lib/shared/schemas/notegen-runtime.test.ts](C:/Users/fungk/Desktop/GitHub/NoteGen/src/lib/shared/schemas/notegen-runtime.test.ts)

Tests must cover:

- valid OCR payloads
- valid parse-quality payloads
- valid extract, prioritize, draft, and verify payloads
- valid provider metrics and exam profile payloads
- negative cases for unsupported final-note shapes

## Evolution Rules

- prefer additive optional fields over silent shape replacement
- keep field names consistent with persisted model names
- avoid stage-specific one-off JSON when a shared contract can be reused
- when a new pipeline need appears, extend the shared runtime contract first, then update worker and API implementations
