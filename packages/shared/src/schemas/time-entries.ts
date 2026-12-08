import { z } from "zod";

// Start a timer. The running entry is the row with endedAt === null.
export const timerStartSchema = z.object({
  description: z.string().max(500).optional(),
  projectId: z.string().optional(),
});

// Create a manual (already-finished) entry.
export const timeEntryCreateSchema = z
  .object({
    description: z.string().max(500).default(""),
    projectId: z.string().optional(),
    startedAt: z.number().int(),
    endedAt: z.number().int(),
    billable: z.boolean().optional(),
  })
  .refine((v) => v.endedAt > v.startedAt, {
    message: "endedAt must be after startedAt",
    path: ["endedAt"],
  });

export const timeEntryUpdateSchema = z
  .object({
    description: z.string().max(500).optional(),
    projectId: z.string().nullable().optional(),
    startedAt: z.number().int().optional(),
    endedAt: z.number().int().nullable().optional(),
    billable: z.boolean().optional(),
    /** Required when editing an entry on a sent/paid invoice. */
    confirmSentInvoiceEdit: z.boolean().optional(),
  })
  .refine(
    (v) => {
      if (
        v.startedAt != null &&
        v.endedAt != null &&
        v.endedAt <= v.startedAt
      ) {
        return false;
      }
      return true;
    },
    { message: "endedAt must be after startedAt", path: ["endedAt"] },
  );

export const timeEntrySchema = z.object({
  id: z.string(),
  ownerUserId: z.string(),
  projectId: z.string().nullable(),
  description: z.string(),
  startedAt: z.number().int(),
  endedAt: z.number().int().nullable(), // null = running
  pausedAt: z.number().int().nullable(), // set while running timer is paused
  billable: z.boolean(),
  hourlyRateCents: z.number().int().nullable(),
  invoicedAt: z.number().int().nullable(), // null = unbilled
  invoiceStatus: z
    .enum(["draft", "sent", "paid", "cancelled"])
    .nullable()
    .optional(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export const recentProjectSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  clientName: z.string(),
  color: z.string(),
});

export type TimerStart = z.infer<typeof timerStartSchema>;
export type TimeEntryCreate = z.infer<typeof timeEntryCreateSchema>;
export type TimeEntryUpdate = z.infer<typeof timeEntryUpdateSchema>;
export type TimeEntry = z.infer<typeof timeEntrySchema>;
export type RecentProject = z.infer<typeof recentProjectSchema>;
