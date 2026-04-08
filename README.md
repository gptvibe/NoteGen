# NoteGen

NoteGen is an exam-oriented, source-grounded web app that converts uploaded PDF and DOCX learning materials into exam-ready study notes through a strict pipeline:

1. Preprocess and normalize source material
2. Extract grounded evidence
3. Prioritize by mode and exam profile
4. Draft a structured note pack
5. Verify every claim before final output

This repository now includes the initial application scaffold, core data model, dashboard shell, auth scaffold, worker scaffold, and infrastructure adapters needed to grow into the full product.

## Stack

- Next.js App Router
- TypeScript strict mode
- Tailwind CSS
- Prisma + Postgres
- Redis/BullMQ worker scaffold
- S3-compatible storage helpers
- Zod environment validation and shared schemas
- Vitest + ESLint + Prettier

## Quick Start

1. Install dependencies:

```powershell
npm install
```

2. Copy environment defaults:

```powershell
Copy-Item .env.example .env
```

3. Start local infrastructure if you want Postgres, Redis, and MinIO quickly:

```powershell
docker compose up -d db redis minio
```

4. Generate Prisma client:

```powershell
npm run prisma:generate
```

5. Apply the initial migration:

```powershell
npm run db:deploy
```

For local development against a disposable database, `npm run db:migrate` is also available.

6. Seed launch plans:

```powershell
npm run db:seed
```

7. Start the web app:

```powershell
npm run dev
```

8. Optionally start worker scaffolds:

```powershell
npm run worker:dev
```

With the worker running, uploading a PDF or DOCX from `/dashboard/documents` stores the original in S3-compatible storage, creates a `ParsingJob`, and persists OCR/source-span/chunk results for inspection.

## Local Auth Scaffold

The repo includes a simple local sign-in scaffold so the dashboard shell is usable before a production auth system is wired.

Default scaffold credentials:

- Email: `demo@notegen.local`
- Password: `notegen-demo`

These can be changed in `.env` with:

- `AUTH_SCAFFOLD_EMAIL`
- `AUTH_SCAFFOLD_PASSWORD`
- `AUTH_ALLOW_SCAFFOLD_LOGIN`

## Core Commands

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
npm run format
```

## Current App Surface

- `/`
  - product landing page and verified-note preview
- `/login`
  - local auth scaffold
- `/dashboard`
  - workspace shell
- `/dashboard/documents`
  - upload flow and parsing results list
- `/dashboard/documents/:documentId`
  - developer parsing inspector with metadata, OCR pages, OCR blocks, source spans, chunks, and warnings
- `/dashboard/jobs`
  - parsing and note-job shell
- `/dashboard/settings`
  - provider, billing, and worker configuration shell
- `/api/health`
  - adapter and infrastructure health summary
- `/api/note-jobs`
  - structured note job API using the NoteGen pipeline

## Data Model Highlights

The Prisma schema includes the required product entities:

- `User`
- `Workspace`
- `Membership`
- `Document`
- `DocumentAsset`
- `SourceSpan`
- `DocumentChunk`
- `ParsingJob`
- `OCRRun`
- `OCRPage`
- `OCRBlock`
- `NoteJob`
- `NotePassRun`
- `NotePack`
- `NoteSection`
- `Citation`
- `Warning`
- `ExamProfile`
- `ExamProfileAsset`
- `Subscription`
- `Plan`
- `UsageLedger`
- `BillingCustomer`
- `ShareLink`
- `PublishedNotePack`

Supporting auth scaffold entities are also included for future expansion.

## Pricing Seed Data

Seeded launch plans use USD pricing:

- Free: 3 jobs per month, max 25 pages per job
- Student: $9 per month, 30 jobs per month, up to 75 pages per job
- Student Pro: $25 per month, 100 jobs per month, up to 200 pages per job
- Teacher: $59 per month, 300 jobs per month, batch upload and publishing
- Add-on: $12 for 25 extra credits

## Current Scope Note

The repository now includes:

- secure PDF/DOCX upload validation
- S3-compatible original storage
- queued parsing jobs
- text-PDF parsing
- scanned-PDF OCR via `tesseract.js`
- DOCX structure extraction
- persisted `OCRRun`, `OCRPage`, `OCRBlock`, `SourceSpan`, `DocumentChunk`, and `Warning` records
- developer inspection UI for parsing results

The next major implementation slice is connecting persisted parsed sources into the full NoteGen note-generation worker and pass persistence path.
