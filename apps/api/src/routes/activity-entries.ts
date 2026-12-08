import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { eq, and, isNull, isNotNull, desc, gte, lte } from "drizzle-orm";
import {
  activityTimerStartSchema,
  activityEntryCreateSchema,
  activityEntryUpdateSchema,
} from "@timeflow/shared";
import { getDb, schema } from "../db/client";
import { requireAuth, type AuthVars } from "../middleware/auth";
import { currentUserId } from "../middleware/user-scope";
import {
  computeTimerEndedAt,
  stopAllRunningTimers,
} from "../lib/stop-all-timers";

const activityEntries = new Hono<{ Bindings: Env; Variables: AuthVars }>();

activityEntries.use("*", requireAuth);

async function assertActivityOwned(
  db: ReturnType<typeof getDb>,
  userId: string,
  activityId: string,
) {
  const rows = await db
    .select({ id: schema.activities.id })
    .from(schema.activities)
    .where(
      and(
        eq(schema.activities.id, activityId),
        eq(schema.activities.ownerUserId, userId),
        isNull(schema.activities.archivedAt),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

activityEntries.get("/running", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const rows = await db
    .select({
      id: schema.activityEntries.id,
      ownerUserId: schema.activityEntries.ownerUserId,
      activityId: schema.activityEntries.activityId,
      description: schema.activityEntries.description,
      startedAt: schema.activityEntries.startedAt,
      endedAt: schema.activityEntries.endedAt,
      pausedAt: schema.activityEntries.pausedAt,
      createdAt: schema.activityEntries.createdAt,
      updatedAt: schema.activityEntries.updatedAt,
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
        isNull(schema.activityEntries.endedAt),
      ),
    )
    .limit(1);
  return c.json(rows[0] ?? null);
});

activityEntries.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const from = c.req.query("from");
  const to = c.req.query("to");
  const conditions = [
    eq(schema.activityEntries.ownerUserId, userId),
    isNotNull(schema.activityEntries.endedAt),
  ];
  if (from)
    conditions.push(gte(schema.activityEntries.startedAt, Number(from)));
  if (to) conditions.push(lte(schema.activityEntries.startedAt, Number(to)));

  const rows = await db
    .select({
      id: schema.activityEntries.id,
      ownerUserId: schema.activityEntries.ownerUserId,
      activityId: schema.activityEntries.activityId,
      description: schema.activityEntries.description,
      startedAt: schema.activityEntries.startedAt,
      endedAt: schema.activityEntries.endedAt,
      pausedAt: schema.activityEntries.pausedAt,
      createdAt: schema.activityEntries.createdAt,
      updatedAt: schema.activityEntries.updatedAt,
      activityName: schema.activities.name,
      activityColor: schema.activities.color,
    })
    .from(schema.activityEntries)
    .innerJoin(
      schema.activities,
      eq(schema.activityEntries.activityId, schema.activities.id),
    )
    .where(and(...conditions))
    .orderBy(desc(schema.activityEntries.startedAt));
  return c.json(rows);
});

activityEntries.post(
  "/start",
  zValidator("json", activityTimerStartSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const input = c.req.valid("json");
    const now = Date.now();

    if (!(await assertActivityOwned(db, userId, input.activityId))) {
      return c.json(
        { error: { code: "not_found", message: "Activity not found" } },
        404,
      );
    }

    await stopAllRunningTimers(db, userId, now);

    const row = {
      id: crypto.randomUUID(),
      ownerUserId: userId,
      activityId: input.activityId,
      description: input.description ?? "",
      startedAt: now,
      endedAt: null,
      pausedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert(schema.activityEntries).values(row);
    return c.json(row, 201);
  },
);

activityEntries.post("/:id/stop", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.activityEntries)
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
        isNull(schema.activityEntries.endedAt),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Running entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  const endedAt = computeTimerEndedAt(entry.startedAt, entry.pausedAt, now);

  const updated = await db
    .update(schema.activityEntries)
    .set({ endedAt, pausedAt: null, updatedAt: now })
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .returning();

  return c.json(updated[0]);
});

activityEntries.post("/:id/pause", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.activityEntries)
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Activity entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  if (entry.endedAt != null) {
    return c.json(
      { error: { code: "conflict", message: "Timer is not running" } },
      409,
    );
  }
  if (entry.pausedAt != null) return c.json(entry);

  const updated = await db
    .update(schema.activityEntries)
    .set({ pausedAt: now, updatedAt: now })
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .returning();
  return c.json(updated[0]);
});

activityEntries.post("/:id/resume", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");
  const now = Date.now();

  const existing = await db
    .select()
    .from(schema.activityEntries)
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Activity entry not found" } },
      404,
    );
  }

  const entry = existing[0]!;
  if (entry.endedAt != null) {
    return c.json(
      { error: { code: "conflict", message: "Timer is not running" } },
      409,
    );
  }
  if (entry.pausedAt == null) return c.json(entry);

  const pauseMs = now - entry.pausedAt;
  const updated = await db
    .update(schema.activityEntries)
    .set({
      startedAt: entry.startedAt + pauseMs,
      pausedAt: null,
      updatedAt: now,
    })
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .returning();
  return c.json(updated[0]);
});

activityEntries.post(
  "/",
  zValidator("json", activityEntryCreateSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const input = c.req.valid("json");
    const now = Date.now();

    if (input.endedAt <= input.startedAt) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "endedAt must be after startedAt",
          },
        },
        400,
      );
    }

    if (!(await assertActivityOwned(db, userId, input.activityId))) {
      return c.json(
        { error: { code: "not_found", message: "Activity not found" } },
        404,
      );
    }

    const row = {
      id: crypto.randomUUID(),
      ownerUserId: userId,
      activityId: input.activityId,
      description: input.description,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      pausedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert(schema.activityEntries).values(row);
    return c.json(row, 201);
  },
);

activityEntries.patch(
  "/:id",
  zValidator("json", activityEntryUpdateSchema),
  async (c) => {
    const db = getDb(c.env.DB);
    const userId = currentUserId(c);
    const id = c.req.param("id");
    const input = c.req.valid("json");

    const existing = await db
      .select()
      .from(schema.activityEntries)
      .where(
        and(
          eq(schema.activityEntries.id, id),
          eq(schema.activityEntries.ownerUserId, userId),
        ),
      )
      .limit(1);

    if (existing.length === 0) {
      return c.json(
        { error: { code: "not_found", message: "Activity entry not found" } },
        404,
      );
    }

    const entry = existing[0]!;
    if (
      input.activityId &&
      !(await assertActivityOwned(db, userId, input.activityId))
    ) {
      return c.json(
        { error: { code: "not_found", message: "Activity not found" } },
        404,
      );
    }

    const startedAt = input.startedAt ?? entry.startedAt;
    const endedAt = input.endedAt !== undefined ? input.endedAt : entry.endedAt;
    if (endedAt != null && endedAt <= startedAt) {
      return c.json(
        {
          error: {
            code: "validation",
            message: "endedAt must be after startedAt",
          },
        },
        400,
      );
    }

    const now = Date.now();
    const updated = await db
      .update(schema.activityEntries)
      .set({
        activityId: input.activityId ?? entry.activityId,
        description: input.description ?? entry.description,
        startedAt,
        endedAt,
        updatedAt: now,
      })
      .where(
        and(
          eq(schema.activityEntries.id, id),
          eq(schema.activityEntries.ownerUserId, userId),
        ),
      )
      .returning();

    return c.json(updated[0]);
  },
);

activityEntries.delete("/:id", async (c) => {
  const db = getDb(c.env.DB);
  const userId = currentUserId(c);
  const id = c.req.param("id");

  const existing = await db
    .select({
      id: schema.activityEntries.id,
      endedAt: schema.activityEntries.endedAt,
    })
    .from(schema.activityEntries)
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    return c.json(
      { error: { code: "not_found", message: "Activity entry not found" } },
      404,
    );
  }

  if (existing[0]!.endedAt == null) {
    return c.json(
      {
        error: {
          code: "running",
          message: "Stop the timer before deleting this entry",
        },
      },
      400,
    );
  }

  await db
    .delete(schema.activityEntries)
    .where(
      and(
        eq(schema.activityEntries.id, id),
        eq(schema.activityEntries.ownerUserId, userId),
      ),
    );

  return c.body(null, 204);
});

export default activityEntries;
