import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { drizzle } from "drizzle-orm/d1";
import { schema } from "../db/client";
import { invoiceStatusByEntryIds } from "./entry-invoice-status";

describe("invoice statuses for complete time history", () => {
  it("batches more than 100 invoiced sessions within D1's parameter limit and scopes them by owner", async () => {
    const parameterCounts: number[] = [];
    const db = drizzle(env.DB, {
      schema,
      logger: {
        logQuery(query, parameters) {
          if (
            query.startsWith("select") &&
            query.includes('"invoice_line_items"')
          )
            parameterCounts.push(parameters.length);
        },
      },
    });
    const now = Date.now();
    const owner = "history_owner";
    const clientId = crypto.randomUUID();
    const invoiceId = crypto.randomUUID();
    await db.insert(schema.clients).values({
      id: clientId,
      ownerUserId: owner,
      name: "Client",
      currency: "USD",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.invoices).values({
      id: invoiceId,
      ownerUserId: owner,
      clientId,
      number: invoiceId,
      status: "sent",
      issueDate: now,
      currency: "USD",
      createdAt: now,
      updatedAt: now,
    });
    const entryIds = Array.from({ length: 105 }, () => crypto.randomUUID());
    for (const id of entryIds) {
      await db.batch([
        db.insert(schema.timeEntries).values({
          id,
          ownerUserId: owner,
          startedAt: 0,
          endedAt: 3600_000,
          invoicedAt: now,
          createdAt: now,
          updatedAt: now,
        }),
        db.insert(schema.invoiceLineItems).values({
          id,
          invoiceId,
          sourceTimeEntryId: id,
          description: "Work",
          quantitySeconds: 3600,
          unitRateCents: 5000,
          amountCents: 5000,
          createdAt: now,
        }),
      ]);
    }
    const statuses = await invoiceStatusByEntryIds(db, owner, entryIds);
    expect(statuses.size).toBe(105);
    expect([...statuses.values()].every((status) => status === "sent")).toBe(
      true,
    );
    expect(parameterCounts).toEqual([100, 7]);
    expect(await invoiceStatusByEntryIds(db, "other_owner", entryIds)).toEqual(
      new Map(),
    );
  });
});
