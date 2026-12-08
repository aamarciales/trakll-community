# 02 — Data model

SQLite (D1) via Drizzle. Schema lives in `apps/api/src/db/schema.ts`; this doc is the human-readable contract. When you change a table, update both.

## Conventions

- **IDs:** text, generated app-side (e.g. `crypto.randomUUID()`), not autoincrement integers.
- **Ownership seam:** every business table has `owner_user_id` (text, the Clerk user id). Every query filters by it. This is the one neutral hook for a future multi-tenant version — do not add more multi-tenant structure now.
- **Money:** integer minor units (cents). A field named `*_cents` is always an integer. Never store floats for money.
- **Time:** integer epoch milliseconds for instants (`started_at`, `ended_at`), integer epoch for dates where only the day matters (`issue_date`, `due_date`). Store UTC; format in the client.
- **Soft delete:** `archived_at` (nullable). Archived rows are hidden by default, not physically deleted.
- **Timestamps:** `created_at`, `updated_at` (epoch ms) on every table.

## Tables

### clients
| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| name | text | |
| email | text? | |
| address | text? | shown on invoices ("billed to") |
| currency | text | default `USD`; the client's billing currency |
| archived_at | int? | |
| created_at / updated_at | int | |

### projects
| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| client_id | text FK → clients.id | |
| name | text | |
| color | text | hex, drives the project dot in the UI |
| hourly_rate_cents | int | the project's billable rate |
| billable | int (0/1) | default 1 |
| budget_hours | real? | null = no hour budget; otherwise cap for progress UI |
| archived_at | int? | |
| created_at / updated_at | int | |

### time_entries
| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| project_id | text? FK → projects.id | nullable: you can start a timer with no project and assign later |
| description | text | default empty |
| started_at | int | epoch ms |
| ended_at | int? | **null means the timer is running** |
| paused_at | int? | set while a running timer is paused; elapsed freezes until resume |
| billable | int (0/1) | snapshotted from the project at creation; editable |
| hourly_rate_cents | int? | rate snapshot at creation; amount = duration × this rate. Null until a billable project is assigned |
| invoiced_at | int? | set when this entry is included in an invoice; null = unbilled |
| created_at / updated_at | int | |

**Derived, not stored:** elapsed seconds (`paused_at ?? now - started_at` while running, else `ended_at - started_at`) and amount (`elapsed_hours × hourly_rate_cents`). The running timer is just the row whose `ended_at` is null. Pause sets `paused_at`; resume shifts `started_at` forward by the pause duration and clears `paused_at`. There is at most one running entry per user; enforce in the start endpoint (stop any running entry first, or reject).

### invoices
| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| client_id | text FK → clients.id | |
| number | text | human invoice number, e.g. `000013`; unique per owner |
| status | text | `draft` \| `sent` \| `paid` \| `cancelled` |
| issue_date | int | |
| due_date | int? | |
| currency | text | copied from the client at creation |
| subtotal_cents | int | sum of line items |
| total_cents | int | subtotal + saved VAT − saved withholding; authoritative for display, PDF, and Finance sync; immutable after issue |
| tax_snapshot | text JSON? | shared `InvoiceTaxSnapshot`: `taxesEnabled`, `vatPercent`, `vatCents`, `irpfPercent`, `irpfCents`; captured from the owner's settings at creation |
| notes | text? | |
| sent_at | int? | first manual `draft → sent` transition; preserved by later edits and status changes; null when the historical send date is unknown |
| paid_at | int? | set by the manual "mark as paid" action |
| created_at / updated_at | int | |

**`overdue` is not stored.** It is derived: `status === 'sent' && due_date != null && due_date < now`. Compute it for display; do not add it as a status value.

Tax and withholding amounts are rounded to integer cents when the invoice is created. Settings changes apply only to new invoices. Removing a linked session from a draft recalculates that draft's subtotal and tax amounts using its saved percentages; it never reads current settings. Issued invoices retain their stored monetary values.

Legacy invoices keep `tax_snapshot = null`: their persisted `total_cents` remains authoritative, and the document omits an unknown tax breakdown. Migration does not infer historical taxes or `sent_at` from current settings or `updated_at`. Display only recorded history; marking an invoice sent records its status without sending an email or recording a client view.

### invoice_line_items
| field | type | notes |
|---|---|---|
| id | text PK | |
| invoice_id | text FK → invoices.id | cascade delete with the invoice |
| description | text | |
| quantity_seconds | int | tracked time being billed |
| unit_rate_cents | int | rate applied |
| amount_cents | int | `round(quantity_seconds / 3600 × unit_rate_cents)` at creation |
| source_time_entry_id | text? | link back to the entry for traceability |
| created_at | int | |

### settings
One row per owner; app settings shared across web/desktop/mobile. The row stores a JSON blob validated by the shared `appSettingsSchema` (zod) on write and re-parsed (defaults merged) on read — adding a setting never needs a migration. localStorage keeps a cache for pre-query rendering; the server row is the source of truth.

| field | type | notes |
|---|---|---|
| owner_user_id | text PK | seam |
| data | text | JSON blob, contract = `appSettingsSchema` in `packages/shared` |
| created_at / updated_at | int | |

### sync_outbox
One row per outbound integration intent (today: paid invoice → Finance income). The intent is persisted before the attempt, so a failed sync is a visible, retryable row (Settings → sync) instead of a lost log line.

| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| kind | text | `invoice_paid` (only kind today) |
| external_id | text | source invoice id; reused on re-sync, no duplicates |
| payload | text | JSON `PatrimonioIncomePayload` |
| status | text | `pending` \| `synced` \| `failed` \| `skipped` |
| attempts | int | incremented per run |
| last_error | text? | failure detail or skip reason |
| synced_at | int? | set on success |
| created_at / updated_at | int | |

### activities
Personal time buckets for the Goals tab (`/goals`). No client, no billing. See `docs/specs/goals.md`.

| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| name | text | e.g. "Aprender inglés", "TikTok" |
| color | text | hex, UI swatch |
| weekly_goal_seconds | int? | optional weekly target |
| archived_at | int? | |
| created_at / updated_at | int | |

### activity_entries
Time logged against an activity. Independent from `time_entries` and invoices.

| field | type | notes |
|---|---|---|
| id | text PK | |
| owner_user_id | text | seam; indexed |
| activity_id | text FK → activities.id | |
| description | text | default empty |
| started_at | int | epoch ms |
| ended_at | int? | **null = running** |
| paused_at | int? | pause while running |
| created_at / updated_at | int | |

**Derived:** elapsed seconds (same rules as work timer). Only one running timer globally (work or activity).

## Billing lifecycle (how the pieces connect)

1. Time is tracked → `time_entries` with `invoiced_at = null` are "unbilled".
2. The invoice builder selects a client's unbilled, billable entries, groups them into line items, and creates an `invoice` (status `draft`) + `invoice_line_items`.
3. Creating the invoice sets `invoiced_at` on those entries so they cannot be double-billed.
4. The owner marks the invoice `sent` (records `sent_at` once), then later `paid` (sets `paid_at` and synchronizes the stored `total_cents` to Finance). Cancelling an invoice clears `invoiced_at` on its entries so they return to the unbilled pool.

Status colors (see `docs/UI-GUIDELINES.md`): unbilled = amber, sent/info = blue, paid = emerald, cancelled = zinc, overdue = rose.

## Finance reconciliation domain

Finance is the merged legacy domain and keeps its existing conventions: tables are prefixed `finance_`, ownership is `user_id`, transaction IDs are autoincrement integers, and multi-currency amounts remain `real`. Every query is still scoped to the authenticated `user_id`.

### finance_accounts

Real bank, wallet, and cash accounts. `opening_balance` is the known balance on `opening_balance_date`; current balance is derived from later account-linked transactions using `flow_direction`. Archiving sets `archived_at`.

### finance_statement_imports

One immutable import batch per statement preview. Stores the source file, account, period, opening/closing balances, calculated closing balance, visible difference, preview rows, duplicate counts, pending counts, and lifecycle (`draft`, `imported`, `reconciled`). A statement can be closed only when its difference is zero and it has no unreconciled movements.

### finance_transactions reconciliation fields

Imported movements carry `statement_import_id`, `external_reference`, a deterministic `fingerprint`, `reconciliation_status`, and `flow_direction`. The nullable `account_amount` stores the movement amount in the linked account's own currency, independently from the transaction's reporting currency; account balance calculations use it when present so cross-currency transfers do not distort either account. The unique `(user_id, account_id, fingerprint)` index prevents the same movement from being imported twice. Historical imported inflows use `tithe_exemption = already_tithed` so reconciliation never recreates giving commitments.

### finance_transfer_matches

Links an outflow and inflow from two different owner accounts. Confirming a pair atomically changes both transactions to `transfer`, assigns the same `transfer_group_id`, preserves each leg's flow direction, and reconciles both. Transfers affect account balances but are excluded from income and expense KPIs.


## Confirmed Finance account balances

`finance_accounts.balance_checkpoint` is nullable JSON validated by the shared reconciliation contract. It stores `balanceCents` as integer minor units, `asOfDate`, and optional `mode` (`current` or `closing`). No checkpoint preserves the existing opening-balance behavior. A closing checkpoint includes all movements through its calendar day, including historical imports recorded later.

A current checkpoint atomically captures `throughTransactionId` for the owner. New same-day manual movements above that frontier affect the balance; `excludedTransactionIds` tracks newly imported same-day historical rows already included in the confirmed balance. Existing manual movements linked during import retain their effect. Earlier days are included and later days count normally. Date-only statements with activity later on the adjustment day require reconfirming the bank balance; the form explains this limitation.

Confirmations are balance baselines, not income or expense transactions. Currency changes are blocked once a checkpoint exists; explicitly changing the opening balance or its date clears the checkpoint.

## Unified giving commitments

`finance_tithe_commitments` is the single list for giving obligations. Legacy `debt` rows remain stored unchanged and are presented as pending (or partial when they have allocations). Historical explicit `paid` statuses are preserved. New allocations use exact cent balances; they never fabricate an allocation to force completion or apply the previous FX tolerance.

`finance_tithe_payments` references the existing expense through `transaction_id`. Registering a payment creates one expense and a payment record. Linking an existing transaction never creates another expense. The user selects the commitments it covers; the full original-currency payment settles their remaining USD total. The implied rate is original amount / selected USD balance, independently of the transaction's reporting FX snapshot. The transaction and its evidence remain unchanged.

`finance_commitment_payments.amount_original_cents` is a nullable integer in the original payment currency. Settlement apportions the complete transaction proportionally across the selected USD balances with integer cumulative boundaries, preserving every cent. Each link stores the exact remaining USD obligation; payment `amount_usd` stores their sum. No new schema is needed. Historical null original amounts remain untouched and are never used to infer spendable FX residuals. All payments with links are hidden from the unlinked-transactions list, including previous explicit partial distributions; unlink first to replace an assignment.

`POST /api/finance/tithe-payments/settle` validates unique selections, owner, expected original amount/currency, no existing transaction allocations, and each expected remaining commitment balance inside a transactional D1 batch. USD payments require the selected USD total to equal the transaction amount. Stale/replayed requests roll back atomically. The old `/distribute` endpoint remains for older clients, but the current UI exclusively uses settlement. Source financial edits remain blocked while linked; unlinking recomputes affected statuses while preserving the expense. Commitments with payment history cannot be deleted directly.

Pending commitments are grouped by month/year. Paid commitments and payment history are separate month/year groups behind an initially closed “Show paid” toggle. Historical explicit paid statuses display their covered obligation in the list; original allocation amounts remain in payment details for audit.
