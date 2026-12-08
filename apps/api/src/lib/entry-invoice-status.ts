import { eq, and, inArray, isNotNull } from "drizzle-orm";
import type { Db } from "../db/client";
import { schema } from "../db/client";

export type EntryInvoiceStatus = "draft" | "sent" | "paid" | "cancelled";

/** Invoice status for a time entry linked via line item (null if not invoiced). */
export async function invoiceStatusForEntry(
  db: Db,
  userId: string,
  entryId: string,
): Promise<EntryInvoiceStatus | null> {
  const rows = await db
    .select({ status: schema.invoices.status })
    .from(schema.invoiceLineItems)
    .innerJoin(
      schema.invoices,
      eq(schema.invoiceLineItems.invoiceId, schema.invoices.id),
    )
    .where(
      and(
        eq(schema.invoiceLineItems.sourceTimeEntryId, entryId),
        eq(schema.invoices.ownerUserId, userId),
      ),
    )
    .limit(1);
  if (rows.length === 0) return null;
  return rows[0]!.status as EntryInvoiceStatus;
}

export async function invoiceStatusByEntryIds(
  db: Db,
  userId: string,
  entryIds: string[],
): Promise<Map<string, EntryInvoiceStatus>> {
  const map = new Map<string, EntryInvoiceStatus>();
  if (entryIds.length === 0) return map;

  // D1 permits 100 bound parameters; the owner condition consumes one.
  const batchSize = 99;
  const ids = [...new Set(entryIds)];
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    const rows = await db
      .select({
        entryId: schema.invoiceLineItems.sourceTimeEntryId,
        status: schema.invoices.status,
      })
      .from(schema.invoiceLineItems)
      .innerJoin(
        schema.invoices,
        eq(schema.invoiceLineItems.invoiceId, schema.invoices.id),
      )
      .where(
        and(
          eq(schema.invoices.ownerUserId, userId),
          isNotNull(schema.invoiceLineItems.sourceTimeEntryId),
          inArray(
            schema.invoiceLineItems.sourceTimeEntryId,
            ids.slice(offset, offset + batchSize),
          ),
        ),
      );

    for (const row of rows) {
      if (row.entryId) map.set(row.entryId, row.status as EntryInvoiceStatus);
    }
  }
  return map;
}

export function isSentOrPaidInvoice(
  status: EntryInvoiceStatus | null | undefined,
): boolean {
  return status === "sent" || status === "paid";
}
