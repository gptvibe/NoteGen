# NoteGen Pipeline Specification

## Purpose

This document defines the mandatory NoteGen note-generation pipeline. Final notes must never be produced by a single summarization prompt. They must pass through preprocessing and four explicit generation passes.

## End-To-End Flow

1. Preprocessing
2. Pass 1 Extract
3. Pass 2 Prioritize
4. Pass 3 Draft
5. Pass 4 Verify
6. Persist final note pack, citations, warnings, and exports

## Canonical Principles

- all important final claims must be backed by citations
- unsupported claims are removed before final output
- warnings are produced as first-class artifacts, not debug notes
- OCR confidence affects downstream trust and phrasing
- every pass must be inspectable and persistable

## Preprocessing

### Goal

Convert uploaded PDF and DOCX files into canonical, traceable source records.

### Inputs

- uploaded `Document`
- original `DocumentAsset`
- optional `ExamProfile`

### Processing

- detect file type
- detect parse mode
- use native extraction for text-based PDFs and DOCX where possible
- detect scanned PDFs and run OCR before chunking
- preserve page mapping and confidence metadata
- construct `SourceSpan` records
- construct `DocumentChunk` records
- derive markdown for readability and export support
- emit document warnings

### Outputs

- canonical document record
- `SourceSpan[]`
- `DocumentChunk[]`
- parse confidence metrics
- OCR metadata and page confidence
- warnings
- derived markdown artifact

### Persistence

- `Document`
- `DocumentAsset`
- `ParsingJob`
- `OCRRun`, `OCRPage`, `OCRBlock` when OCR is used
- `SourceSpan`
- `DocumentChunk`
- `Warning`
- derived markdown object in storage

## Pass 1: Extract

### Goal

Extract grounded evidence only from canonical document chunks. No outside knowledge is allowed.

### Inputs

- canonical documents from preprocessing
- `DocumentChunk[]`
- `SourceSpan[]`
- mode
- optional exam profile metadata

### Processing

- identify candidate facts, definitions, formulas, traps, and question-pattern evidence
- attach source-span references to every extracted item
- attach page references and support confidence
- do not rewrite into final user prose yet

### Outputs

- evidence items with:
  - statement
  - evidence kind
  - source span IDs
  - page numbers
  - support confidence
  - exam-grounding flag
- extraction warnings and metrics

### Persistence

- `NotePassRun(passName=EXTRACT)`
- optional extract artifact in object storage for large jobs

## Pass 2: Prioritize

### Goal

Re-rank and structure extracted evidence according to mode and exam profile.

### Inputs

- Pass 1 evidence items
- note mode
- optional exam profile

### Processing

- score evidence by mode
- compress more aggressively for Cram
- retain balance for Standard
- allow deeper structure for Mastery
- suppress exam-specific behavior that lacks grounded exam-profile support
- generate section keys and recall prompts

### Outputs

- prioritized note candidates
- section assignments
- priority scores
- suppressed item counts
- warnings about weak exam-profile grounding

### Persistence

- `NotePassRun(passName=PRIORITIZE)`
- optional ranking artifact in object storage

## Pass 3: Draft

### Goal

Create a structured draft note pack while keeping provenance attached to every important claim.

### Inputs

- prioritized items from Pass 2

### Processing

- turn prioritized evidence into sectioned note claims
- generate note titles and recall prompts
- preserve citation candidates for each drafted item
- keep structure concise and mode-appropriate

### Outputs

- draft sections
- draft items
- carried citation span IDs
- draft metrics

### Persistence

- `NotePassRun(passName=DRAFT)`
- optional draft artifact in object storage

## Pass 4: Verify

### Goal

Create the only final output allowed to reach users.

### Inputs

- draft note pack
- original citation span references
- canonical `SourceSpan` records
- OCR confidence metadata
- warnings accumulated so far

### Processing

- resolve draft claims back to source spans
- confirm support exists for every important claim
- remove unsupported claims
- weaken partially supported claims
- apply stricter caution to low-confidence OCR-derived material
- generate final citation objects
- carry forward warnings that remain relevant to the final pack

### Outputs

- final verified note pack
- final note sections
- final citations
- final warnings
- verification metrics:
  - verified claims
  - weakened claims
  - removed claims

### Persistence

- `NotePassRun(passName=VERIFY)`
- `NotePack`
- `NoteSection`
- `Citation`
- `Warning`
- final markdown export or share artifact

## Persistence Strategy By Stage

### General Rules

- every stage must persist input and output summaries
- full payloads may be stored in JSON columns or object storage depending on size
- relational tables store the authoritative workflow status and queryable metadata
- object storage stores large artifacts and debug payloads

### Recommended Pattern

- `ParsingJob` persists preprocessing state
- `NoteJob` persists top-level generation state
- `NotePassRun` persists pass-level status, metrics, input JSON, and output JSON
- `NotePack`, `NoteSection`, and `Citation` persist only verified final content

## Retry And Failure Behavior

### Preprocessing Retries

- native extraction failures may retry a bounded number of times
- OCR page failures may retry per page or per OCR run
- repeated OCR failure should end in a failed parsing job with explicit warnings or failure reasons

### Generation Retries

- each pass retries independently using persisted prior pass output
- a later pass must not rerun earlier successful passes unless upstream inputs changed
- verification failures should not publish partial drafts

### Failure States

- parsing failure blocks note generation for affected documents
- note-pass failure blocks final output
- partial warnings may still be persisted for debugging even when final notes are not produced

## Warning Creation Rules

Warnings are created whenever trust, completeness, or exam grounding is weakened.

### Common Warning Sources

- weak parsing confidence
- OCR required but unavailable
- low OCR confidence
- visually dependent pages
- formula-heavy pages
- table-loss risk
- incomplete parse
- weak exam-profile grounding
- unsupported draft claims removed during verification

### Warning Lifecycle

- preprocessing emits document warnings
- later passes may add exam-profile or unsupported-claim warnings
- final note packs inherit all relevant warnings that affect user trust

## Citation Propagation

Citation propagation starts at `SourceSpan`.

### Flow

1. `SourceSpan` anchors extracted text to page, offsets, and confidence
2. `DocumentChunk` stores the source span IDs used in chunking
3. Pass 1 evidence items inherit `citationSpanIds`
4. Pass 2 preserves those IDs while re-ranking
5. Pass 3 preserves those IDs while drafting claims
6. Pass 4 resolves those IDs into final citation objects and relational `Citation` rows

### Final Citation Requirements

- every important final claim has at least one citation
- citation metadata includes source span ID, page number, and strength
- citation strength is derived from source confidence and verification outcome

## OCR Confidence And Downstream Trust

OCR confidence must affect later stages, not just preprocessing logs.

### Downstream Effects

- low-confidence OCR creates warnings during preprocessing
- low-confidence OCR lowers support confidence for downstream evidence
- verification weakens claim language for OCR-derived evidence below the confidence threshold
- very weak or missing OCR may cause claim removal instead of cautious phrasing

### Recommended Threshold Behavior

- strong OCR confidence
  - normal verification behavior
- moderate OCR confidence
  - allow claim with partial citation strength and visible caution when needed
- weak OCR confidence
  - weaken language and mark citations as weak
- missing OCR support
  - remove unsupported claims from final output

## Final Output Rule

Only Pass 4 output is eligible for:

- on-screen note viewing
- markdown export
- share links
- published note packs

Pass 3 output is internal-only and must never be treated as final product output.
