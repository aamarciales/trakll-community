import { Hono } from "hono";
import { eq, and, isNull, isNotNull, gte, lte } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import { amountCents } from "../lib/money";
import { zValidator } from "@hono/zod-validator";
import {
  dashboardQuerySchema,
  type DashboardCurrencyKpis,
} from "@timeflow/shared";
import { dashboardCalendar } from "../lib/dashboard-calendar";

const dashboard = new Hono<{ Bindings: Env; Variables: AuthVars }>();
dashboard.use("*", requireAuth);

dashboard.get(
  "/summary",
  zValidator("query", dashboardQuerySchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const now = Date.now();
    const { timeZone } = c.req.valid("query");
    const { weekDays, months } = dashboardCalendar(now, timeZone);
    const periodStart = weekDays[0]!.fromMs;

    const entries = await db
      .select({
        startedAt: schema.timeEntries.startedAt,
        endedAt: schema.timeEntries.endedAt,
        projectId: schema.timeEntries.projectId,
        projectName: schema.projects.name,
        projectColor: schema.projects.color,
      })
      .from(schema.timeEntries)
      .leftJoin(
        schema.projects,
        and(
          eq(schema.timeEntries.projectId, schema.projects.id),
          eq(schema.projects.ownerUserId, userId),
        ),
      )
      .where(
        and(
          eq(schema.timeEntries.ownerUserId, userId),
          isNotNull(schema.timeEntries.endedAt),
          gte(schema.timeEntries.startedAt, periodStart),
          lte(schema.timeEntries.startedAt, now),
        ),
      );

    const hoursByDayMap = new Map<string, number>();
    const projectHoursMap = new Map<
      string,
      { projectName: string; color: string; seconds: number }
    >();
    let hoursTrackedSeconds = 0;

    for (const day of weekDays) hoursByDayMap.set(day.date, 0);

    for (const row of entries) {
      const seconds = Math.floor((row.endedAt! - row.startedAt) / 1000);
      hoursTrackedSeconds += seconds;
      const dayKey = weekDays.find(
        (day) => row.startedAt >= day.fromMs && row.startedAt <= day.toMs,
      )?.date;
      if (dayKey && hoursByDayMap.has(dayKey)) {
        hoursByDayMap.set(dayKey, (hoursByDayMap.get(dayKey) ?? 0) + seconds);
      }
      const pid = row.projectId ?? "none";
      const existing = projectHoursMap.get(pid);
      if (existing) {
        existing.seconds += seconds;
      } else {
        projectHoursMap.set(pid, {
          projectName: row.projectName ?? "Sin proyecto",
          color: row.projectColor ?? "#71717a",
          seconds,
        });
      }
    }

    const unbilledRows = await db
      .select({
        startedAt: schema.timeEntries.startedAt,
        endedAt: schema.timeEntries.endedAt,
        hourlyRateCents: schema.timeEntries.hourlyRateCents,
        currency: schema.clients.currency,
      })
      .from(schema.timeEntries)
      .leftJoin(
        schema.projects,
        and(
          eq(schema.timeEntries.projectId, schema.projects.id),
          eq(schema.projects.ownerUserId, userId),
        ),
      )
      .leftJoin(
        schema.clients,
        and(
          eq(schema.projects.clientId, schema.clients.id),
          eq(schema.clients.ownerUserId, userId),
        ),
      )
      .where(
        and(
          eq(schema.timeEntries.ownerUserId, userId),
          eq(schema.timeEntries.billable, true),
          isNull(schema.timeEntries.invoicedAt),
          isNotNull(schema.timeEntries.endedAt),
          isNotNull(schema.timeEntries.hourlyRateCents),
        ),
      );

    const moneyMap = new Map<string, DashboardCurrencyKpis>();
    function moneyFor(currency: string) {
      let money = moneyMap.get(currency);
      if (!money) {
        money = {
          currency,
          unbilledCents: 0,
          earningsCents: 0,
          earningsPrevCents: 0,
        };
        moneyMap.set(currency, money);
      }
      return money;
    }
    for (const row of unbilledRows) {
      const seconds = Math.floor((row.endedAt! - row.startedAt) / 1000);
      moneyFor(row.currency ?? "USD").unbilledCents += amountCents(
        seconds,
        row.hourlyRateCents!,
      );
    }
    const monthStart = months[5]!.fromMs;
    const prevMonthStart = months[4]!.fromMs;

    const paidInvoices = await db
      .select({
        totalCents: schema.invoices.totalCents,
        paidAt: schema.invoices.paidAt,
        currency: schema.invoices.currency,
      })
      .from(schema.invoices)
      .where(
        and(
          eq(schema.invoices.ownerUserId, userId),
          eq(schema.invoices.status, "paid"),
        ),
      );

    for (const inv of paidInvoices) {
      const at = inv.paidAt ?? 0;
      const money = moneyFor(inv.currency);
      if (at >= monthStart && at <= now) money.earningsCents += inv.totalCents;
      if (at >= prevMonthStart && at < monthStart)
        money.earningsPrevCents += inv.totalCents;
    }
    if (moneyMap.size === 0) moneyFor("USD");
    const moneyByCurrency = [...moneyMap.values()].sort((a, b) =>
      a.currency.localeCompare(b.currency),
    );
    const earningsByCurrency = moneyByCurrency.map(({ currency }) => ({
      currency,
      months: months.map(({ month, fromMs, toMs }) => ({
        month,
        cents: paidInvoices
          .filter(
            (inv) =>
              inv.currency === currency &&
              inv.paidAt != null &&
              inv.paidAt >= fromMs &&
              inv.paidAt <= Math.min(toMs, now),
          )
          .reduce((sum, inv) => sum + inv.totalCents, 0),
      })),
    }));

    const hoursByProject = [...projectHoursMap.entries()]
      .filter(([id]) => id !== "none")
      .map(([projectId, v]) => ({
        projectId,
        projectName: v.projectName,
        color: v.color,
        seconds: v.seconds,
      }))
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 8);

    const primary = moneyByCurrency[0]!;

    return c.json({
      kpis: {
        hoursTrackedSeconds,
        ...primary,
        moneyByCurrency,
      },
      charts: {
        hoursByDay: [...hoursByDayMap.entries()].map(([date, seconds]) => ({
          date,
          seconds,
        })),
        earningsByMonth: earningsByCurrency[0]!.months,
        earningsByCurrency,
        hoursByProject,
      },
    });
  },
);

export default dashboard;
