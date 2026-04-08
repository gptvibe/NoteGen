# NoteGen Product PRD

## Product Overview

NoteGen is an exam-oriented, source-grounded SaaS web app that converts uploaded PDF and DOCX learning materials into exam-ready study notes.

NoteGen is not a generic summarizer. It is a study-note system optimized for revision, recall, and exam performance under clear trust rules.

## User Types

### Students

Students use NoteGen to:

- turn lecture slides, revision packets, class handouts, and textbook excerpts into concise notes
- reduce time spent reformatting material before studying
- focus on high-yield facts, formulas, definitions, traps, and question-ready points
- get warned when scanned PDFs, weak OCR, or incomplete parsing make notes less reliable

### Teachers

Teachers use NoteGen to:

- convert curriculum packs, lesson handouts, and marking guidance into revision-ready notes
- produce notes for multiple classes or modules more quickly
- publish note packs for students where plan features allow
- batch-process multiple teaching documents and maintain source-grounded trust

## Exact Product Promise

NoteGen will:

- turn uploaded learning materials into concise, exam-ready study notes
- keep every important final claim grounded in uploaded source material
- prioritize what matters for revision rather than producing long generic summaries
- show warnings when trust is weakened by OCR quality, parse gaps, visual loss, or weak exam grounding
- exclude unsupported claims from the final notes shown, exported, or shared

## Why NoteGen Is Better Than a Generic Summarizer

Generic summarizers optimize for fluent compression. NoteGen optimizes for exam usefulness and trust.

NoteGen is better because it includes:

- citation-backed note claims tied to source spans
- a dedicated verification pass before any final notes are shown
- OCR-aware trust handling for scanned PDFs
- warnings for incomplete parsing, visual loss risk, tables, formulas, and weak extraction
- meaningful study modes for different revision depth and time pressure
- exam-profile-aware prioritization that only activates when supported
- teacher-oriented workflow support, publishing support, and self-host support

## Core Modes

### Cram

Cram is last-minute revision mode.

It should produce:

- the shortest useful note pack
- highest-yield facts, formulas, definitions, and traps
- compressed sections optimized for fast scanning before an exam
- minimal explanatory expansion beyond what is needed to pass

### Standard

Standard is everyday revision mode.

It should produce:

- balanced study notes
- clear explanations for core ideas
- common mistakes and recall prompts
- practical exam support without over-expanding into textbook-style detail

### Mastery

Mastery is deepest concise mode.

It should produce:

- richer but still concise explanations
- subtle distinctions and likely misses
- grounded question-pattern guidance when exam-profile evidence supports it
- stronger conceptual structure while remaining a study note, not a textbook

## Trust Requirements

The following are non-negotiable product behaviors.

### Citations

- Every important claim in final output must have one or more citations.
- Citations must resolve to source spans derived from uploaded documents.
- Citations must remain traceable through preprocessing, chunking, drafting, verification, export, and sharing.

### Warnings

- Warning states must be visible to users whenever trust is weakened.
- Warnings must surface weak OCR, weak parsing, incomplete extraction, visual dependency, formula-heavy pages, and table-loss risk.
- Warnings must also surface weak exam-profile grounding when exam-specific advice is suppressed or uncertain.

### Verification

- Final user-visible notes must come only from Pass 4 Verify.
- Pass 4 must check drafted claims against grounded evidence and citation candidates.
- Verification must strengthen, weaken, or remove claims before final output is allowed.

### Unsupported Claims Removed

- Unsupported claims must be removed before notes are shown, exported, published, or shared.
- Partially supported claims must be simplified or weakened.
- Unsupported exam-specific guidance must not survive verification.

### OCR-Aware Caution For Scanned PDFs

- The system must detect scanned-image PDFs and route them through OCR before chunking.
- OCR confidence must influence downstream trust handling.
- Low-confidence OCR claims must be phrased cautiously or removed.
- OCR weakness must generate warnings visible in final output and job inspection views.

## Exam Profile Concept

Exam profiles are optional structured context objects that influence prioritization and presentation.

An exam profile may represent:

- Generic Course
- AQA
- AP
- Cambridge
- IB

An exam profile can contain:

- board or exam-family metadata
- command words
- question patterns
- structured curriculum priorities
- supporting exam-profile files

Exam profiles change outputs by:

- re-ranking extracted evidence during Pass 2 Prioritize
- enabling grounded exam-tip sections
- enabling likely question-pattern sections in Mastery mode
- suppressing exam-specific behavior when the profile is not grounded by evidence or trusted structured profile data

## Hosted SaaS Mode

Hosted SaaS mode is the default managed commercial deployment.

Characteristics:

- NoteGen hosts the web app, workers, database, queue, and object storage
- billing is enabled through the Stripe billing adapter
- users subscribe to plans in USD
- hosted tenants receive product-managed upgrades, monitoring, and pipeline operations

## Self-Host Mode

Self-host mode is for institutions, teams, or developers that deploy NoteGen in their own environment.

Characteristics:

- deployment uses Docker-compatible infrastructure
- billing may be fully disabled through the `billing-none` adapter
- storage, database, queue, and provider settings are supplied by the operator
- self-host preserves the same 4-pass trust model and OCR-aware pipeline even when SaaS billing is absent

## Pricing And Metering

External pricing must stay simple and human-readable. Internal metering may use credits and page bands for stable cost control and operational enforcement.

All prices are in USD.

### Launch Pricing

- Free: 3 jobs per month, max 25 pages per job
- Student: $9 per month, 30 jobs per month, up to 75 pages per job
- Student Pro: $25 per month, 100 jobs per month, up to 200 pages per job
- Teacher: $59 per month, 300 jobs per month, batch upload and publishing
- Add-on: $12 for 25 extra credits

### Why External Pricing Is Simple But Internal Metering Uses Credits

External pricing is simple because users should understand value in plan terms, not model tokens or infrastructure details.

Internal metering uses credits because:

- cost scales more closely with page bands than with plan labels alone
- scanned PDFs and large uploads create meaningful operational variance
- page-band credits create stable usage enforcement without exposing token pricing
- the billing layer can stay adapter-based while usage enforcement remains consistent across hosted and self-hosted modes

## Success Criteria

NoteGen succeeds when:

- students trust the notes enough to revise from them directly
- teachers can produce and publish revision packs without rewriting material manually
- every final note pack is visibly better than a generic AI summary in usefulness and trust
- weak inputs produce explicit caution rather than silent hallucination
- hosted SaaS and self-host deployment both preserve the same product trust guarantees
