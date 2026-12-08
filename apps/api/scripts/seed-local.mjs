#!/usr/bin/env node
/**
 * Populate local D1 with demo data for dashboard development.
 * Local only — never pass --remote.
 *
 * Usage:
 *   SEED_OWNER_USER_ID=user_xxx pnpm db:seed:local
 *
 * Get your Clerk user id from the Clerk dashboard or from the JWT/session
 * while logged in (e.g. user_2abc... in Clerk → Users).
 */

import { execFileSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ownerId = process.env.SEED_OWNER_USER_ID?.trim();
if (!ownerId) {
  console.error(
    "Missing SEED_OWNER_USER_ID (your Clerk user id, e.g. user_2abc...).",
  );
  process.exit(1);
}

if (!/^user_[A-Za-z0-9]+$/.test(ownerId)) {
  console.warn(
    "Warning: SEED_OWNER_USER_ID does not look like a Clerk user id.",
  );
}

const now = Date.now();
const DAY = 86_400_000;
const HOUR = 3_600_000;

function startOfDayMs(ms) {
  const d = new Date(ms);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

function dayAt(daysAgo, hourUtc, minute = 0) {
  const base = startOfDayMs(now) - daysAgo * DAY;
  return base + hourUtc * HOUR + minute * 60_000;
}

function sqlStr(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function amountCents(seconds, rateCents) {
  return Math.round((seconds / 3600) * rateCents);
}

const ids = {
  client1: "seed-client-acme",
  client2: "seed-client-nova",
  client3: "seed-client-retainer",
  proj1: "seed-proj-brand",
  proj2: "seed-proj-web",
  proj3: "seed-proj-support",
  proj4: "seed-proj-workshop",
  proj5: "seed-proj-internal",
  invDraft: "seed-invoice-draft",
  invPaid: "seed-invoice-paid",
  invPaidPrev: "seed-invoice-paid-prev",
  liDraft: "seed-li-draft",
  liPaid: "seed-li-paid",
  liPaidPrev: "seed-li-paid-prev",
};

const timeEntries = [
  {
    id: "seed-te-01",
    proj: ids.proj1,
    daysAgo: 0,
    startH: 9,
    durMin: 120,
    desc: "Brand review",
  },
  {
    id: "seed-te-02",
    proj: ids.proj2,
    daysAgo: 0,
    startH: 14,
    durMin: 90,
    desc: "Component polish",
  },
  {
    id: "seed-te-03",
    proj: ids.proj3,
    daysAgo: 1,
    startH: 10,
    durMin: 45,
    desc: "Support triage",
  },
  {
    id: "seed-te-04",
    proj: ids.proj2,
    daysAgo: 2,
    startH: 11,
    durMin: 7,
    desc: "Quick fix",
  },
  {
    id: "seed-te-05",
    proj: ids.proj1,
    daysAgo: 2,
    startH: 15,
    durMin: 210,
    desc: "Design sprint",
  },
  {
    id: "seed-te-06",
    proj: ids.proj4,
    daysAgo: 3,
    startH: 9,
    durMin: 180,
    desc: "Workshop prep",
  },
  {
    id: "seed-te-07",
    proj: ids.proj2,
    daysAgo: 4,
    startH: 13,
    durMin: 240,
    desc: "Sprint build",
  },
  {
    id: "seed-te-08",
    proj: ids.proj3,
    daysAgo: 5,
    startH: 10,
    durMin: 60,
    desc: "Client call",
  },
  {
    id: "seed-te-09",
    proj: ids.proj1,
    daysAgo: 6,
    startH: 16,
    durMin: 150,
    desc: "Moodboards",
  },
  {
    id: "seed-te-10",
    proj: ids.proj5,
    daysAgo: 10,
    startH: 9,
    durMin: 90,
    desc: "Admin",
    billable: 0,
  },
  {
    id: "seed-te-11",
    proj: ids.proj2,
    daysAgo: 14,
    startH: 11,
    durMin: 300,
    desc: "Feature launch",
  },
  {
    id: "seed-te-12",
    proj: ids.proj4,
    daysAgo: 21,
    startH: 14,
    durMin: 120,
    desc: "Facilitation",
  },
  {
    id: "seed-te-13",
    proj: ids.proj1,
    daysAgo: 25,
    startH: 10,
    durMin: 180,
    desc: "Identity pass",
  },
  {
    id: "seed-te-invoiced",
    proj: ids.proj1,
    daysAgo: 8,
    startH: 9,
    durMin: 360,
    desc: "Billed brand work",
    invoiced: true,
  },
];

const projectRates = {
  [ids.proj1]: 15_000,
  [ids.proj2]: 12_000,
  [ids.proj3]: 8_500,
  [ids.proj4]: 18_000,
  [ids.proj5]: 0,
};

const statements = [];

statements.push(
  `DELETE FROM invoice_line_items WHERE invoice_id LIKE 'seed-%';`,
  `DELETE FROM invoices WHERE id LIKE 'seed-%' AND owner_user_id = ${sqlStr(ownerId)};`,
  `DELETE FROM time_entries WHERE id LIKE 'seed-%' AND owner_user_id = ${sqlStr(ownerId)};`,
  `DELETE FROM projects WHERE id LIKE 'seed-%' AND owner_user_id = ${sqlStr(ownerId)};`,
  `DELETE FROM clients WHERE id LIKE 'seed-%' AND owner_user_id = ${sqlStr(ownerId)};`,
);

const clients = [
  {
    id: ids.client1,
    name: "Acme Studio",
    email: "billing@acme.demo",
    currency: "USD",
  },
  {
    id: ids.client2,
    name: "Nova Labs",
    email: "ops@nova.demo",
    currency: "USD",
  },
  { id: ids.client3, name: "Retainer Co", email: null, currency: "USD" },
];

for (const cl of clients) {
  statements.push(
    `INSERT INTO clients (id, owner_user_id, name, email, address, currency, archived_at, created_at, updated_at)
     VALUES (${sqlStr(cl.id)}, ${sqlStr(ownerId)}, ${sqlStr(cl.name)}, ${cl.email ? sqlStr(cl.email) : "NULL"}, NULL, ${sqlStr(cl.currency)}, NULL, ${now}, ${now});`,
  );
}

const projects = [
  {
    id: ids.proj1,
    clientId: ids.client1,
    name: "Brand refresh",
    color: "#a78bfa",
    rate: 15_000,
  },
  {
    id: ids.proj2,
    clientId: ids.client1,
    name: "Marketing site",
    color: "#60a5fa",
    rate: 12_000,
  },
  {
    id: ids.proj3,
    clientId: ids.client2,
    name: "Support block",
    color: "#34d399",
    rate: 8_500,
  },
  {
    id: ids.proj4,
    clientId: ids.client2,
    name: "Workshops",
    color: "#f472b6",
    rate: 18_000,
  },
  {
    id: ids.proj5,
    clientId: ids.client3,
    name: "Internal",
    color: "#71717a",
    rate: 0,
    billable: 0,
  },
];

for (const p of projects) {
  const billable = p.billable === 0 ? 0 : 1;
  statements.push(
    `INSERT INTO projects (id, owner_user_id, client_id, name, color, hourly_rate_cents, billable, archived_at, created_at, updated_at)
     VALUES (${sqlStr(p.id)}, ${sqlStr(ownerId)}, ${sqlStr(p.clientId)}, ${sqlStr(p.name)}, ${sqlStr(p.color)}, ${p.rate}, ${billable}, NULL, ${now}, ${now});`,
  );
}

for (const te of timeEntries) {
  const started = dayAt(te.daysAgo, te.startH);
  const ended = started + te.durMin * 60_000;
  const rate = projectRates[te.proj] ?? 0;
  const billable = te.billable === 0 ? 0 : 1;
  const invoicedAt = te.invoiced ? now - 5 * DAY : null;
  statements.push(
    `INSERT INTO time_entries (id, owner_user_id, project_id, description, started_at, ended_at, billable, hourly_rate_cents, invoiced_at, created_at, updated_at)
     VALUES (${sqlStr(te.id)}, ${sqlStr(ownerId)}, ${sqlStr(te.proj)}, ${sqlStr(te.desc)}, ${started}, ${ended}, ${billable}, ${rate}, ${invoicedAt ?? "NULL"}, ${now}, ${now});`,
  );
}

const paidEntrySeconds = 360 * 60;
const paidAmount = amountCents(paidEntrySeconds, projectRates[ids.proj1]);
const prevPaidAmount = 42_500;
const draftAmount = amountCents(7200, projectRates[ids.proj2]);

function startOfMonthMs(ms) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

const monthStart = startOfMonthMs(now);
const prevMonthMid = monthStart - 15 * DAY;
const paidAtThisMonth = monthStart + 5 * DAY;
const paidAtPrevMonth = prevMonthMid;

statements.push(
  `INSERT INTO invoices (id, owner_user_id, client_id, number, status, issue_date, due_date, currency, subtotal_cents, total_cents, notes, paid_at, created_at, updated_at)
   VALUES (${sqlStr(ids.invDraft)}, ${sqlStr(ownerId)}, ${sqlStr(ids.client1)}, 'SEED-DRAFT', 'draft', ${now - 2 * DAY}, ${now + 14 * DAY}, 'USD', ${draftAmount}, ${draftAmount}, 'Demo draft', NULL, ${now}, ${now});`,
  `INSERT INTO invoice_line_items (id, invoice_id, description, quantity_seconds, unit_rate_cents, amount_cents, source_time_entry_id, created_at)
   VALUES (${sqlStr(ids.liDraft)}, ${sqlStr(ids.invDraft)}, 'Marketing site — pending', 7200, ${projectRates[ids.proj2]}, ${draftAmount}, NULL, ${now});`,
  `INSERT INTO invoices (id, owner_user_id, client_id, number, status, issue_date, due_date, currency, subtotal_cents, total_cents, notes, paid_at, created_at, updated_at)
   VALUES (${sqlStr(ids.invPaid)}, ${sqlStr(ownerId)}, ${sqlStr(ids.client1)}, 'SEED-PAID', 'paid', ${now - 20 * DAY}, ${now - 6 * DAY}, 'USD', ${paidAmount}, ${paidAmount}, 'Demo paid (this month)', ${paidAtThisMonth}, ${now}, ${now});`,
  `INSERT INTO invoice_line_items (id, invoice_id, description, quantity_seconds, unit_rate_cents, amount_cents, source_time_entry_id, created_at)
   VALUES (${sqlStr(ids.liPaid)}, ${sqlStr(ids.invPaid)}, 'Brand — billed block', ${paidEntrySeconds}, ${projectRates[ids.proj1]}, ${paidAmount}, ${sqlStr("seed-te-invoiced")}, ${now});`,
  `INSERT INTO invoices (id, owner_user_id, client_id, number, status, issue_date, due_date, currency, subtotal_cents, total_cents, notes, paid_at, created_at, updated_at)
   VALUES (${sqlStr(ids.invPaidPrev)}, ${sqlStr(ownerId)}, ${sqlStr(ids.client2)}, 'SEED-PAID-2', 'paid', ${prevMonthMid - 10 * DAY}, ${prevMonthMid}, 'USD', ${prevPaidAmount}, ${prevPaidAmount}, 'Demo paid (last month)', ${paidAtPrevMonth}, ${now}, ${now});`,
  `INSERT INTO invoice_line_items (id, invoice_id, description, quantity_seconds, unit_rate_cents, amount_cents, source_time_entry_id, created_at)
   VALUES (${sqlStr(ids.liPaidPrev)}, ${sqlStr(ids.invPaidPrev)}, 'Nova retainer', 10_800, ${projectRates[ids.proj3]}, ${prevPaidAmount}, NULL, ${now});`,
);

const sql = statements.join("\n");
const dir = dirname(fileURLToPath(import.meta.url));
const tmpFile = join(dir, ".seed-local-tmp.sql");
writeFileSync(tmpFile, sql, "utf8");

try {
  console.log(`Seeding local D1 for ${ownerId}…`);
  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "trakll-community-db",
      "--local",
      `--file=${tmpFile}`,
    ],
    { stdio: "inherit", cwd: join(dir, "..") },
  );
  console.log(
    "Done. Refresh /dashboard (ensure API uses local D1 via wrangler dev).",
  );
} finally {
  try {
    unlinkSync(tmpFile);
  } catch {
    /* ignore */
  }
}
