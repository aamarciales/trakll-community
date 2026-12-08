import { z } from "zod";

export const goalsActivityBreakdownSchema = z.object({
  activityId: z.string(),
  activityName: z.string(),
  activityColor: z.string(),
  seconds: z.number().int().nonnegative(),
  weeklyGoalSeconds: z.number().int().positive().nullable(),
});

export const goalsSummarySchema = z.object({
  todaySeconds: z.number().int().nonnegative(),
  weekSeconds: z.number().int().nonnegative(),
  topActivityToday: z
    .object({
      activityId: z.string(),
      activityName: z.string(),
      activityColor: z.string(),
      seconds: z.number().int().nonnegative(),
    })
    .nullable(),
  charts: z.object({
    hoursByDay: z.array(
      z.object({
        date: z.string(),
        seconds: z.number().int().nonnegative(),
      }),
    ),
  }),
  byActivity: z.array(goalsActivityBreakdownSchema),
});

export type GoalsSummary = z.infer<typeof goalsSummarySchema>;
export type GoalsActivityBreakdown = z.infer<
  typeof goalsActivityBreakdownSchema
>;
