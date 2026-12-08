import { z } from "zod";

export const activityCreateSchema = z.object({
  name: z.string().min(1).max(200),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "color must be a hex like #A78BFA"),
  weeklyGoalSeconds: z.number().int().positive().nullable().optional(),
});

export const activityUpdateSchema = activityCreateSchema.partial();

export const activitySchema = activityCreateSchema.extend({
  id: z.string(),
  ownerUserId: z.string(),
  weeklyGoalSeconds: z.number().int().positive().nullable(),
  archivedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export type ActivityCreate = z.infer<typeof activityCreateSchema>;
export type ActivityUpdate = z.infer<typeof activityUpdateSchema>;
export type Activity = z.infer<typeof activitySchema>;
