import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, isNotNull, gte, lte } from "drizzle-orm";
import { dashboardQuerySchema } from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import {
  rollingCivilDays,
  zonedDayBounds,
  zonedWeekBounds,
} from "../lib/zoned-range";

const goals = new Hono<{ Bindings: Env; Variables: AuthVars }>();
goals.use("*", requireAuth);

const CHART_DAYS = 7;

goals.get("/summary", zValidator("query", dashboardQuerySchema), async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const now = Date.now();
  const { timeZone } = c.req.valid("query");
  const week = zonedWeekBounds(now, timeZone);
  const today = zonedDayBounds(now, timeZone);
  const chartDays = rollingCivilDays(now, timeZone, CHART_DAYS);
  const chartStart = chartDays[0]!.fromMs;

  const [activities, entries] = await Promise.all([
    db
      .select()
      .from(schema.activities)
      .where(
        and(
          eq(schema.activities.ownerUserId, userId),
          isNull(schema.activities.archivedAt),
        ),
      ),
    db
      .select({
        activityId: schema.activityEntries.activityId,
        startedAt: schema.activityEntries.startedAt,
        endedAt: schema.activityEntries.endedAt,
        activityName: schema.activities.name,
        activityColor: schema.activities.color,
      })
      .from(schema.activityEntries)
      .innerJoin(
        schema.activities,
        eq(schema.activityEntries.activityId, schema.activities.id),
      )
      .where(
        and(
          eq(schema.activityEntries.ownerUserId, userId),
          isNotNull(schema.activityEntries.endedAt),
          gte(schema.activityEntries.startedAt, chartStart),
          lte(schema.activityEntries.startedAt, now),
        ),
      ),
  ]);

  const activityMeta = new Map(
    activities.map((a) => [
      a.id,
      { name: a.name, color: a.color, weeklyGoalSeconds: a.weeklyGoalSeconds },
    ]),
  );

  const hoursByDayMap = new Map<string, number>(
    chartDays.map((day) => [day.date, 0]),
  );

  const weekByActivity = new Map<string, number>();
  const todayByActivity = new Map<string, number>();
  let todaySeconds = 0;
  let weekSeconds = 0;

  for (const row of entries) {
    const seconds = Math.floor((row.endedAt! - row.startedAt) / 1000);
    const day = chartDays.find(
      (candidate) =>
        row.startedAt >= candidate.fromMs && row.startedAt <= candidate.toMs,
    );
    if (day) {
      hoursByDayMap.set(day.date, (hoursByDayMap.get(day.date) ?? 0) + seconds);
    }
    if (row.startedAt >= week.fromMs && row.startedAt <= week.toMs) {
      weekSeconds += seconds;
      weekByActivity.set(
        row.activityId,
        (weekByActivity.get(row.activityId) ?? 0) + seconds,
      );
    }
    if (row.startedAt >= today.fromMs && row.startedAt <= now) {
      todaySeconds += seconds;
      todayByActivity.set(
        row.activityId,
        (todayByActivity.get(row.activityId) ?? 0) + seconds,
      );
    }
  }

  let topActivityToday: {
    activityId: string;
    activityName: string;
    activityColor: string;
    seconds: number;
  } | null = null;
  for (const [activityId, seconds] of todayByActivity) {
    const meta = activityMeta.get(activityId);
    if (!meta) continue;
    if (!topActivityToday || seconds > topActivityToday.seconds) {
      topActivityToday = {
        activityId,
        activityName: meta.name,
        activityColor: meta.color,
        seconds,
      };
    }
  }

  const byActivity = activities
    .map((a) => ({
      activityId: a.id,
      activityName: a.name,
      activityColor: a.color,
      seconds: weekByActivity.get(a.id) ?? 0,
      weeklyGoalSeconds: a.weeklyGoalSeconds,
    }))
    .sort((a, b) => b.seconds - a.seconds);

  return c.json({
    todaySeconds,
    weekSeconds,
    topActivityToday,
    charts: {
      hoursByDay: [...hoursByDayMap.entries()].map(([date, seconds]) => ({
        date,
        seconds,
      })),
    },
    byActivity,
  });
});

export default goals;
