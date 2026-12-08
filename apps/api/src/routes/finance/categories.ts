import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { financeSchema, getFinanceDb } from "../../db/finance-db";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const SYSTEM_CATEGORIES = [
  {
    name: "Groceries",
    color: "#10B981",
    icon: "shopping-cart",
    type: "expense" as const,
  },
  {
    name: "Dining out",
    color: "#F59E0B",
    icon: "utensils",
    type: "expense" as const,
  },
  { name: "Housing", color: "#3B82F6", icon: "home", type: "expense" as const },
  {
    name: "Utilities",
    color: "#06B6D4",
    icon: "zap",
    type: "expense" as const,
  },
  {
    name: "Subscriptions",
    color: "#8B5CF6",
    icon: "calendar",
    type: "expense" as const,
  },
  {
    name: "Transport",
    color: "#F97316",
    icon: "car",
    type: "expense" as const,
  },
  { name: "Health", color: "#EF4444", icon: "heart", type: "expense" as const },
  {
    name: "Education",
    color: "#6366F1",
    icon: "book",
    type: "expense" as const,
  },
  { name: "Home", color: "#A78BFA", icon: "sofa", type: "expense" as const },
  {
    name: "Personal care",
    color: "#EC4899",
    icon: "sparkles",
    type: "expense" as const,
  },
  {
    name: "Tithe & offerings",
    color: "#B8923A",
    icon: "heart-handshake",
    type: "expense" as const,
  },
  {
    name: "Debt",
    color: "#A83E2B",
    icon: "credit-card",
    type: "expense" as const,
  },
  {
    name: "Taxes",
    color: "#78716C",
    icon: "landmark",
    type: "expense" as const,
  },
  {
    name: "Bank fees",
    color: "#9CA3AF",
    icon: "banknote",
    type: "expense" as const,
  },
  {
    name: "Pets",
    color: "#FB923C",
    icon: "paw-print",
    type: "expense" as const,
  },
  {
    name: "Other",
    color: "#9CA3AF",
    icon: "more-horizontal",
    type: "expense" as const,
  },
  {
    name: "Salary",
    color: "#2D4A3E",
    icon: "briefcase",
    type: "income" as const,
  },
  {
    name: "Freelance",
    color: "#10B981",
    icon: "code",
    type: "income" as const,
  },
  {
    name: "Advance",
    color: "#84CC16",
    icon: "trending-up",
    type: "income" as const,
  },
  {
    name: "Debt collection",
    color: "#22C55E",
    icon: "hand-coins",
    type: "income" as const,
  },
  {
    name: "Other income",
    color: "#14B8A6",
    icon: "plus-circle",
    type: "income" as const,
  },
  {
    name: "Transfers",
    color: "#6B7280",
    icon: "refresh-cw",
    type: "expense" as const,
  },
];

const categories = new Hono<{ Bindings: Env; Variables: AuthVars }>();
categories.use("*", requireAuth);

categories.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);

  const existing = await db
    .select({ id: financeSchema.categories.id })
    .from(financeSchema.categories)
    .where(
      and(
        eq(financeSchema.categories.userId, userId),
        eq(financeSchema.categories.isSystem, true),
      ),
    );

  if (existing.length === 0) {
    for (const cat of SYSTEM_CATEGORIES) {
      await db.insert(financeSchema.categories).values({
        ...cat,
        userId,
        isSystem: true,
      });
    }
  }

  const results = await db.query.categories.findMany({
    where: (cat, { eq }) => eq(cat.userId, userId),
  });

  return c.json(results);
});

categories.post("/", async (c) => {
  const userId = currentUserId(c);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const result = await db
    .insert(financeSchema.categories)
    .values({
      name: body.name,
      color: body.color,
      icon: body.icon,
      type: body.type,
      isSystem: body.isSystem ?? false,
      userId,
    })
    .returning();

  return c.json(result[0]);
});

categories.put("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const body = await c.req.json();
  const db = getFinanceDb(c.env.DB);

  const updates: Record<string, unknown> = {};
  const allowedFields = ["name", "color", "icon", "type", "isSystem"];
  for (const key of allowedFields) {
    if (body[key] !== undefined) updates[key] = body[key];
  }

  const result = await db
    .update(financeSchema.categories)
    .set(updates)
    .where(
      and(
        eq(financeSchema.categories.id, id),
        eq(financeSchema.categories.userId, userId),
      ),
    )
    .returning();

  return c.json(result[0]);
});

categories.delete("/:id", async (c) => {
  const userId = currentUserId(c);
  const id = parseInt(c.req.param("id"), 10);
  const db = getFinanceDb(c.env.DB);

  await db
    .delete(financeSchema.categories)
    .where(
      and(
        eq(financeSchema.categories.id, id),
        eq(financeSchema.categories.userId, userId),
      ),
    );

  return c.json({ success: true });
});

export default categories;
