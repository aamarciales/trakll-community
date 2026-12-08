import { Hono } from "hono";
import { isFinanceCurrencyCode } from "@timeflow/shared";
import { getFinanceDb } from "../../db/finance-db";
import { resolveFxRateForUser } from "../../lib/finance/fx-rates";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import { currentUserId } from "../../middleware/user-scope";

const fxRate = new Hono<{ Bindings: Env; Variables: AuthVars }>();
fxRate.use("*", requireAuth);

/** Daily FX quote for the user's secondary currency (or ?currency=MXN). */
fxRate.get("/", async (c) => {
  const userId = currentUserId(c);
  const db = getFinanceDb(c.env.DB);
  const requested = c.req.query("currency");

  if (requested && !isFinanceCurrencyCode(requested)) {
    return c.json({ error: "Unsupported currency" }, 400);
  }

  const quote = await resolveFxRateForUser(db, userId, requested ?? undefined);
  return c.json({
    currency: quote.currency,
    rate: quote.rate,
    source: quote.source,
    date: quote.date,
    fetchedAt: quote.fetchedAt,
    eurToUsd: quote.eurToUsd,
    isManualOverride: quote.isManualOverride,
  });
});

export default fxRate;
