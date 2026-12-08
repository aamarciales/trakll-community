import { z } from "zod";

export const syncOutboxStatusSchema = z.enum([
  "pending",
  "synced",
  "failed",
  "skipped",
]);

export const syncOutboxItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  externalId: z.string(),
  status: syncOutboxStatusSchema,
  attempts: z.number().int(),
  lastError: z.string().nullable(),
  syncedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
  /** Human label derived from the payload (invoice number · client). */
  label: z.string(),
});

export type SyncOutboxStatus = z.infer<typeof syncOutboxStatusSchema>;
export type SyncOutboxItem = z.infer<typeof syncOutboxItemSchema>;
