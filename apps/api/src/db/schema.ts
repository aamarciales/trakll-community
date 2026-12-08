import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { InvoiceTaxSnapshot } from "@timeflow/shared";

// Finance ("Patrimonio") tables, merged into this database. Kept in a separate
// file because they follow that app's conventions (autoincrement ids, real
// money, user_id) and are namespaced `finance_*`.
export * from "./finance-schema";

// See docs/02-data-model.md. Money in integer cents; time in epoch ms (UTC).
// Every business table carries owner_user_id (the one multi-tenant seam).

const ownership = {
  ownerUserId: text("owner_user_id").notNull(),
};
const timestamps = {
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
};

export const clients = sqliteTable(
  "clients",
  {
    id: text("id").primaryKey(),
    ...ownership,
    name: text("name").notNull(),
    email: text("email"),
    address: text("address"),
    currency: text("currency").notNull().default("USD"),
    archivedAt: integer("archived_at"),
    ...timestamps,
  },
  (t) => ({ ownerIdx: index("clients_owner_idx").on(t.ownerUserId) }),
);

export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    ...ownership,
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    name: text("name").notNull(),
    color: text("color").notNull(),
    hourlyRateCents: integer("hourly_rate_cents").notNull().default(0),
    billable: integer("billable", { mode: "boolean" }).notNull().default(true),
    /** Null = no hour budget on this project. */
    budgetHours: real("budget_hours"),
    archivedAt: integer("archived_at"),
    ...timestamps,
  },
  (t) => ({
    ownerIdx: index("projects_owner_idx").on(t.ownerUserId),
    clientIdx: index("projects_client_idx").on(t.clientId),
  }),
);

export const timeEntries = sqliteTable(
  "time_entries",
  {
    id: text("id").primaryKey(),
    ...ownership,
    projectId: text("project_id").references(() => projects.id),
    description: text("description").notNull().default(""),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"), // null = running
    pausedAt: integer("paused_at"), // set while running timer is paused
    billable: integer("billable", { mode: "boolean" }).notNull().default(true),
    hourlyRateCents: integer("hourly_rate_cents"), // rate snapshot at creation
    invoicedAt: integer("invoiced_at"), // null = unbilled
    ...timestamps,
  },
  (t) => ({
    ownerIdx: index("time_entries_owner_idx").on(t.ownerUserId),
    runningIdx: index("time_entries_running_idx").on(t.ownerUserId, t.endedAt),
  }),
);

export const invoices = sqliteTable(
  "invoices",
  {
    id: text("id").primaryKey(),
    ...ownership,
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id),
    number: text("number").notNull(),
    status: text("status").notNull().default("draft"),
    issueDate: integer("issue_date").notNull(),
    dueDate: integer("due_date"),
    currency: text("currency").notNull(),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    taxSnapshot: text("tax_snapshot", {
      mode: "json",
    }).$type<InvoiceTaxSnapshot>(),
    sentAt: integer("sent_at"),
    notes: text("notes"),
    paidAt: integer("paid_at"),
    ...timestamps,
  },
  (t) => ({
    ownerIdx: index("invoices_owner_idx").on(t.ownerUserId),
    numberUniq: uniqueIndex("invoices_owner_number_uniq").on(
      t.ownerUserId,
      t.number,
    ),
  }),
);

export const invoiceLineItems = sqliteTable(
  "invoice_line_items",
  {
    id: text("id").primaryKey(),
    invoiceId: text("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    quantitySeconds: integer("quantity_seconds").notNull(),
    unitRateCents: integer("unit_rate_cents").notNull(),
    amountCents: integer("amount_cents").notNull(),
    sourceTimeEntryId: text("source_time_entry_id"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => ({
    invoiceIdx: index("invoice_line_items_invoice_idx").on(t.invoiceId),
  }),
);

/**
 * App settings: one row per owner. `data` is a JSON blob validated by the
 * shared appSettingsSchema on write and re-parsed (defaults merged) on read,
 * so adding a setting never needs a migration.
 */
export const settings = sqliteTable("settings", {
  ownerUserId: text("owner_user_id").primaryKey(),
  data: text("data").notNull(),
  ...timestamps,
});

/**
 * Outbox for the trakll→finance paid-invoice sync. One row per sync intent;
 * failed rows stay visible (Settings UI) and retryable instead of vanishing
 * into fire-and-forget logs — secret desync in 2026-06 lost 5 invoices that way.
 */
export const syncOutbox = sqliteTable(
  "sync_outbox",
  {
    id: text("id").primaryKey(),
    ...ownership,
    kind: text("kind").notNull(), // "invoice_paid" is the only kind today
    externalId: text("external_id").notNull(), // source invoice id
    payload: text("payload").notNull(), // JSON PatrimonioIncomePayload
    status: text("status").notNull().default("pending"), // pending | synced | failed
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    syncedAt: integer("synced_at"),
    ...timestamps,
  },
  (t) => ({
    ownerIdx: index("sync_outbox_owner_idx").on(t.ownerUserId),
    statusIdx: index("sync_outbox_status_idx").on(t.ownerUserId, t.status),
  }),
);

/** Personal time buckets — no client, no billing. See docs/specs/goals.md */
export const activities = sqliteTable(
  "activities",
  {
    id: text("id").primaryKey(),
    ...ownership,
    name: text("name").notNull(),
    color: text("color").notNull(),
    weeklyGoalSeconds: integer("weekly_goal_seconds"),
    archivedAt: integer("archived_at"),
    ...timestamps,
  },
  (t) => ({ ownerIdx: index("activities_owner_idx").on(t.ownerUserId) }),
);

export const activityEntries = sqliteTable(
  "activity_entries",
  {
    id: text("id").primaryKey(),
    ...ownership,
    activityId: text("activity_id")
      .notNull()
      .references(() => activities.id),
    description: text("description").notNull().default(""),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    pausedAt: integer("paused_at"),
    ...timestamps,
  },
  (t) => ({
    ownerIdx: index("activity_entries_owner_idx").on(t.ownerUserId),
    activityIdx: index("activity_entries_activity_idx").on(t.activityId),
    runningIdx: index("activity_entries_running_idx").on(
      t.ownerUserId,
      t.endedAt,
    ),
  }),
);
