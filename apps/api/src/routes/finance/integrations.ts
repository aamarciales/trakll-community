import { Hono } from "hono";
import { getFinanceDb } from "../../db/finance-db";
import {
  createTrakllIncomeTransaction,
  findExistingTrakllIncome,
  trakllIncomeBodySchema,
} from "../../lib/finance/trakll-integration";

const INTEGRATION_SECRET_HEADER = "x-integration-secret";

const integrations = new Hono<{ Bindings: Env }>();

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const ua = new Uint8Array(da);
  const ub = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i]! ^ ub[i]!;
  return diff === 0;
}

async function assertIntegrationSecret(c: {
  req: { header: (name: string) => string | undefined };
  env: Env;
}): Promise<boolean> {
  const provided = c.req.header(INTEGRATION_SECRET_HEADER);
  const expected = c.env.PATRIMONIO_INTEGRATION_SECRET;
  if (!expected || !provided) return false;
  return timingSafeEqual(provided, expected);
}

// POST /api/finance/integrations/trakll/income — trakll paid invoice → finance income
integrations.post("/trakll/income", async (c) => {
  if (!(await assertIntegrationSecret(c))) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const userId = c.env.TRAKLL_INTEGRATION_USER_ID;
  if (!userId) {
    return c.json({ error: "Integration user not configured" }, 503);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const parsed = trakllIncomeBodySchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      400,
    );
  }

  const db = getFinanceDb(c.env.DB);

  const existing = await findExistingTrakllIncome(
    db,
    userId,
    parsed.data.externalId,
  );
  if (existing?.id) {
    return c.json({ id: existing.id, created: false });
  }

  try {
    const tx = await createTrakllIncomeTransaction(db, userId, parsed.data);
    if (!tx?.id) {
      return c.json({ error: "Failed to create transaction" }, 500);
    }
    return c.json({ id: tx.id, created: true });
  } catch (err) {
    if (err instanceof Error && err.message === "NO_INCOME_CATEGORY") {
      return c.json(
        { error: "No income category configured for trakll sync" },
        422,
      );
    }
    console.error("[finance/trakll-integration] create failed", err);
    return c.json({ error: "Internal error" }, 500);
  }
});

export default integrations;
