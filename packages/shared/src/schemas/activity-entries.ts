import { z } from "zod";

export const activityTimerStartSchema = z.object({
  activityId: z.string().min(1),
  description: z.string().max(500).optional(),
});

export const activityEntryCreateSchema = z.object({
  activityId: z.string().min(1),
  description: z.string().max(500).default(""),
  startedAt: z.number().int(),
  endedAt: z.number().int(),
});

export const activityEntryUpdateSchema = z.object({
  activityId: z.string().min(1).optional(),
  description: z.string().max(500).optional(),
  startedAt: z.number().int().optional(),
  endedAt: z.number().int().nullable().optional(),
});

export const activityEntrySchema = z.object({
  id: z.string(),
  ownerUserId: z.string(),
  activityId: z.string(),
  description: z.string(),
  startedAt: z.number().int(),
  endedAt: z.number().int().nullable(),
  pausedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export const activityEntryWithActivitySchema = activityEntrySchema.extend({
  activityName: z.string(),
  activityColor: z.string(),
});

export type ActivityTimerStart = z.infer<typeof activityTimerStartSchema>;
export type ActivityEntryCreate = z.infer<typeof activityEntryCreateSchema>;
export type ActivityEntryUpdate = z.infer<typeof activityEntryUpdateSchema>;
export type ActivityEntry = z.infer<typeof activityEntrySchema>;
export type ActivityEntryWithActivity = z.infer<
  typeof activityEntryWithActivitySchema
>;
