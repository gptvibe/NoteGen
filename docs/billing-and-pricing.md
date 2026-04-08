# NoteGen Billing And Pricing

## Billing Principles

NoteGen pricing must be simple externally and stable internally.

External users should understand:

- plan name
- monthly price in USD
- jobs per month
- maximum pages per job
- whether advanced teacher workflows are included

Internal enforcement should rely on credits, page bands, and usage-ledger records rather than exposing token pricing.

## Launch Pricing

All prices are in USD.

- Free: $0 per month, 3 jobs per month, max 25 pages per job
- Student: $9 per month, 30 jobs per month, up to 75 pages per job
- Student Pro: $25 per month, 100 jobs per month, up to 200 pages per job
- Teacher: $59 per month, 300 jobs per month, batch upload and publishing
- Add-on: $12 for 25 extra credits

## Internal Credit Logic

Internal page-band credit logic is:

- 1 credit = up to 50 pages
- 2 credits = 51 to 150 pages
- 3 credits = 151 to 300 pages

Rules:

- page counts above 300 are oversized and rejected unless product policy changes
- credits are internal accounting units and must not be surfaced as token pricing
- credits are consumed per successful or billable note job according to product policy

## Plan Rules

### Free

- 3 jobs per month
- max 25 pages per job
- no batch upload
- no publishing

### Student

- 30 jobs per month
- max 75 pages per job
- no batch upload
- no publishing

### Student Pro

- 100 jobs per month
- max 200 pages per job
- no batch upload by default
- no publishing by default

### Teacher

- 300 jobs per month
- max 300 pages per job
- batch upload enabled
- publishing enabled

## Why Simple Pricing Uses Internal Credits

Credits exist because the true operating cost of NoteGen depends more on page volume, OCR needs, and pipeline complexity than on a flat plan label alone.

Credits allow NoteGen to:

- enforce usage consistently across hosted and self-host modes
- absorb model and OCR cost variation without exposing token pricing
- handle large document bands predictably
- keep customer-facing pricing simple

## Usage Ledger Behavior

`UsageLedger` is the authoritative record of billable or enforceable usage.

Each ledger entry should record:

- workspace
- related note job when available
- plan code
- credits delta
- page count
- jobs consumed
- description
- timestamp

### Ledger Rules

- create a ledger entry when a job consumes plan capacity or extra credits
- negative `creditsDelta` values represent credit consumption
- add-on credit purchases create positive credit ledger entries
- failed jobs should be refunded or not charged according to product policy; the policy must be explicit and auditable
- ledger entries must remain immutable after creation except for controlled adjustment entries

## Stripe-Hosted SaaS Flow

Hosted SaaS uses the `billing-stripe` adapter.

### Checkout Flow

1. User selects a paid plan
2. App creates or finds a `BillingCustomer`
3. App requests a Stripe Checkout Session using plan-linked environment configuration
4. User completes checkout in Stripe
5. Webhook updates `Subscription` status and period boundaries
6. Workspace plan enforcement uses `Subscription`, `Plan`, and `UsageLedger`

### Stripe Rules

- Stripe IDs and secrets must come from environment variables
- no Stripe IDs or secrets may be hardcoded
- Stripe is optional infrastructure, not a hard dependency for the whole product

## Billing-None Self-Host Flow

Self-host mode uses the `billing-none` adapter.

### Behavior

- no Stripe dependency is required
- no hosted checkout or subscription portal is shown
- plan enforcement may use operator-configured defaults or seeded plan data
- usage ledger behavior still exists so limits remain stable and inspectable

### Why This Matters

- self-host deployments must not be blocked by commercial SaaS billing integration
- institutions can still enforce local quotas or simply run with permissive policy

## Oversized Upload Handling

Oversized uploads are documents whose total page count exceeds the current plan's per-job limit or exceeds the product-wide 300-page ceiling.

### Required Behavior

- reject jobs above the product-wide maximum page band
- reject jobs above the current plan's per-job limit
- return a clear reason before the expensive generation stages run
- do not enqueue OCR or note generation once the job is known to be oversized
- guide the user to split the document or upgrade plans where applicable

## Exhausted Credit Behavior

When a workspace has exhausted its monthly job allowance or available credits:

- new note jobs must be blocked before generation begins
- the API should return a structured denial reason
- the UI should explain whether the limit is a monthly job cap, per-job page cap, or credit exhaustion
- hosted SaaS users should be able to purchase the extra-credit add-on when enabled

## Plan Downgrade Behavior

Downgrades must be predictable and non-destructive.

### Recommended Rules

- the current paid subscription remains active until the current billing period ends unless canceled immediately by policy
- existing note packs, documents, and published artifacts are preserved
- new usage after the downgrade effective date is enforced against the lower plan
- teacher-only capabilities such as batch upload and publishing are disabled for future actions when the downgrade takes effect
- existing published note packs may remain accessible, but creating new published packs should require an eligible plan

## Enforcement Order

Before a note job is accepted, NoteGen should evaluate limits in this order:

1. valid workspace and plan context
2. monthly job limit
3. per-job maximum page limit
4. product-wide page-band ceiling
5. available credits or add-on balance
6. queue admission

## Implementation Notes

The billing system should be split into two layers:

- pricing and subscription presentation
- internal metering and enforcement

This keeps pricing simple while preserving operational control over:

- OCR-heavy jobs
- long documents
- subscription changes
- hosted versus self-host deployment modes
