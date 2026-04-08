# NoteGen Architecture

## Architecture Goals

The NoteGen architecture must satisfy six product constraints:

- source-grounded outputs only
- strict preprocessing plus 4-pass generation
- inspectable persistence across the full job lifecycle
- OCR-aware trust handling for scanned PDFs
- adapter-based providers and billing
- deployability in both hosted SaaS and self-host environments

## App Structure

The codebase is organized around clear boundaries:

- `src/app`
  - Next.js App Router pages and API routes
  - current routes include `/`, `/api/health`, and `/api/note-jobs`
- `src/lib/notegen`
  - NoteGen schemas, demo fixtures, markdown rendering, and pipeline orchestration
- `src/lib/billing`
  - plan definitions, plan enforcement, and billing adapters
- `src/lib/providers`
  - model-provider interface plus concrete adapters
- `src/lib/jobs`
  - queue names and Redis-backed BullMQ setup
- `src/lib/storage`
  - S3-compatible object storage helpers
- `prisma`
  - schema and seed data
- `docs`
  - product, architecture, pipeline, and pricing specifications

Production expansion should preserve this boundary model and add:

- `src/lib/parsing`
- `src/lib/ocr`
- `src/lib/workers`
- `src/lib/persistence`
- `src/app/(dashboard)`

## Database Entities

The Prisma schema defines the core product data model.

### Identity And Multi-Tenancy

- `User`
- `Workspace`
- `Membership`

### Documents And Parsing

- `Document`
- `DocumentAsset`
- `ParsingJob`
- `OCRRun`
- `OCRPage`
- `OCRBlock`
- `SourceSpan`
- `DocumentChunk`

### Note Generation

- `NoteJob`
- `NoteJobDocument`
- `NotePassRun`
- `NotePack`
- `NoteSection`
- `Citation`
- `Warning`

### Exam Profiles

- `ExamProfile`
- `ExamProfileAsset`

### Billing And Usage

- `Plan`
- `Subscription`
- `BillingCustomer`
- `UsageLedger`

### Sharing And Publishing

- `ShareLink`
- `PublishedNotePack`

## Storage Architecture

NoteGen uses S3-compatible object storage for binary and derived artifacts.

### Objects Stored In S3-Compatible Storage

- original uploaded PDF and DOCX files
- derived markdown renderings
- pass artifacts for inspection and debugging
- OCR page images or OCR intermediate files where needed
- note exports
- exam-profile supporting assets

### Storage Design Rules

- Postgres stores metadata, IDs, references, warnings, and traceability fields
- object storage stores large blobs and derived files
- object keys should be deterministic by workspace, document, job, and pass
- artifacts needed for audits or debugging should be persistable without bloating relational rows

## Queue And Worker Architecture

Redis or Valkey backs BullMQ queues.

### Queues

- `notegen:parsing`
- `notegen:note-generation`

### Worker Roles

- parsing workers
  - file-type detection
  - native PDF or DOCX extraction
  - scanned-PDF detection
  - OCR dispatch and canonical source assembly
- note-generation workers
  - Pass 1 Extract
  - Pass 2 Prioritize
  - Pass 3 Draft
  - Pass 4 Verify
  - final artifact persistence

### Worker Design

- jobs must be idempotent by document or note-job identifier
- pass outputs must be persisted after each successful step
- retries should happen at step boundaries, not by replaying partially committed internal state
- worker telemetry must emit timing, failure reason, and warning counts

## Document Parsing Architecture

Document parsing is the preprocessing layer and is not optional.

### Supported Inputs

- PDF
- DOCX

### Parsing Flow

1. Accept uploaded binary and persist a `DocumentAsset`
2. Detect file type and parsing mode
3. For text PDFs, use native extraction
4. For DOCX, use native structure extraction for headings and paragraphs
5. For scanned PDFs, render pages and run OCR before chunking
6. Normalize all extracted content into canonical structured records
7. Generate markdown only as a derived human-readable artifact

### Canonical Parsing Output

Each document must normalize into:

- parse mode
- parse confidence
- page mapping
- `SourceSpan` records
- `DocumentChunk` records
- warning records
- derived markdown artifact

## Scanned-PDF OCR Architecture

Scanned PDFs require a separate OCR-aware branch.

### OCR Flow

1. Detect likely scanned PDF by missing or weak text layer
2. Create a `ParsingJob` and `OCRRun`
3. Render pages into images where needed
4. Run OCR page-by-page
5. Persist `OCRPage` confidence and text
6. Persist `OCRBlock` confidence and geometry if available
7. Convert OCR results into traceable `SourceSpan` records
8. Emit warnings for low-confidence OCR, incomplete pages, and visual dependency

### OCR Trust Rules

- OCR confidence is first-class metadata, not debug-only metadata
- low-confidence OCR must weaken downstream claims
- OCR-derived content can never be treated as equally trustworthy to strong native extraction without verification

## 4-Pass Generation Architecture

NoteGen never uses a single-prompt summarization architecture for final notes.

### Pass Structure

- Preprocessing
  - canonicalize sources and warnings
- Pass 1 Extract
  - grounded evidence only
- Pass 2 Prioritize
  - mode-aware and exam-profile-aware ranking
- Pass 3 Draft
  - structured note pack with provenance carried through
- Pass 4 Verify
  - final claim validation and trust enforcement

### Persistence

Each note job should persist:

- `NoteJob`
- `NotePassRun` for every pass
- `Warning` records emitted during parsing or generation
- final `NotePack`, `NoteSection`, and `Citation` rows only from Pass 4 output

## Verification And Citation Architecture

Verification is the final safety gate.

### Verification Responsibilities

- ensure every important final claim maps to one or more source spans
- remove unsupported claims
- weaken partially supported claims
- apply stricter caution for OCR-derived low-confidence evidence
- suppress exam-specific advice without grounded profile support

### Citation Flow

- `SourceSpan` is the canonical evidence anchor
- `DocumentChunk` stores span references for chunk-level operations
- Pass 1 evidence items carry `citationSpanIds`
- Pass 2 prioritized items preserve those references
- Pass 3 drafted items preserve those references
- Pass 4 resolves citations to final `Citation` records and export-visible citation metadata

## Provider Adapter Architecture

Providers are abstracted behind a common interface so NoteGen can support multiple OpenAI-compatible backends without changing pipeline logic.

### Required Provider Capabilities

- `supportsStructuredOutputs`
- `supportsVision`
- `supportsLongContext`
- `supportsReasoningControls`
- `supportsFileInputs`

### Adapters

- OpenAI Responses API adapter
- Generic OpenAI-compatible adapter
- Demo adapter for local development and test safety

### Design Rules

- all structured model I/O must be Zod-validated
- provider selection is configuration-driven
- raw model choice appears only in advanced settings, not in the main user flow
- default model is `gpt-5.4-mini`

## Billing Adapter Architecture

Billing is adapter-based so hosted and self-host deployments can share enforcement logic while differing in payment integration.

### Billing Adapters

- `billing-none`
- `billing-stripe`

### Responsibilities

- billing adapters manage subscription and checkout interactions
- plan enforcement remains a product-domain concern
- usage credits and ledger rules must work even when billing is disabled

## Self-Host Deployment Architecture

Self-host deployment uses Docker-based infrastructure with configuration supplied by the operator.

### Core Services

- Next.js app container
- Postgres
- Redis or Valkey
- S3-compatible storage such as MinIO
- worker containers for parsing and note generation

### Self-Host Guarantees

- the 4-pass pipeline remains unchanged
- OCR and warning behavior remain unchanged
- billing can be disabled without disabling usage enforcement logic
- provider adapters can point to OpenAI or other compatible endpoints

## Risks And Mitigations

### Risk: Visual Information Loss

Problem:
- diagrams, tables, formulas, and graph labels may not survive parsing cleanly

Mitigation:
- detect visual dependency and table-loss risk
- surface warnings
- avoid overstating claims from visually dependent pages

### Risk: Weak OCR

Problem:
- scanned pages may produce inaccurate text that looks fluent

Mitigation:
- persist OCR confidence by page and block
- weaken or remove low-confidence claims in Pass 4
- display OCR-specific caution warnings

### Risk: Unsupported Exam Advice

Problem:
- model output may invent board-specific advice

Mitigation:
- require grounded exam-profile evidence
- suppress unsupported exam-pattern sections in Pass 2
- verify final claims in Pass 4

### Risk: Large Upload Cost Variance

Problem:
- long documents and OCR-heavy files create cost spikes

Mitigation:
- use internal page-band credits
- enforce per-job plan limits
- route expensive work through queues and workers

### Risk: Single-Step Hallucination

Problem:
- one-shot summarization makes provenance and trust enforcement weak

Mitigation:
- use mandatory preprocessing plus 4 passes
- persist pass inputs and outputs
- allow inspection and debugging of every stage
