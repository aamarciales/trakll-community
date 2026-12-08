import { z } from "zod";

export const dashboardQuerySchema = z.object({
  timeZone: z
    .string()
    .default("UTC")
    .refine((timeZone) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone }).format(0);
        return true;
      } catch {
        return false;
      }
    }, "Invalid time zone"),
});

export const currencyAmountSchema = z.object({
  currency: z.string(),
  cents: z.number().int().nonnegative(),
});

export const dashboardCurrencyKpisSchema = z.object({
  currency: z.string(),
  unbilledCents: z.number().int().nonnegative(),
  earningsCents: z.number().int().nonnegative(),
  earningsPrevCents: z.number().int().nonnegative(),
});

export const dashboardDayPointSchema = z.object({
  date: z.string(),
  seconds: z.number().int().nonnegative(),
});

export const dashboardMonthEarningsSchema = z.object({
  month: z.string(),
  cents: z.number().int().nonnegative(),
});

export const dashboardProjectHoursSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  color: z.string(),
  seconds: z.number().int().nonnegative(),
});

export const dashboardSummarySchema = z.object({
  kpis: z.object({
    hoursTrackedSeconds: z.number().int().nonnegative(),
    unbilledCents: z.number().int().nonnegative(),
    earningsCents: z.number().int().nonnegative(),
    earningsPrevCents: z.number().int().nonnegative(),
    currency: z.string(),
    moneyByCurrency: z.array(dashboardCurrencyKpisSchema),
  }),
  charts: z.object({
    hoursByDay: z.array(dashboardDayPointSchema),
    earningsByMonth: z.array(dashboardMonthEarningsSchema),
    earningsByCurrency: z.array(
      z.object({
        currency: z.string(),
        months: z.array(dashboardMonthEarningsSchema),
      }),
    ),
    hoursByProject: z.array(dashboardProjectHoursSchema),
  }),
});

export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;
export type CurrencyAmount = z.infer<typeof currencyAmountSchema>;
export type DashboardCurrencyKpis = z.infer<typeof dashboardCurrencyKpisSchema>;
export type DashboardDayPoint = z.infer<typeof dashboardDayPointSchema>;
export type DashboardMonthEarnings = z.infer<
  typeof dashboardMonthEarningsSchema
>;
export type DashboardProjectHours = z.infer<typeof dashboardProjectHoursSchema>;
