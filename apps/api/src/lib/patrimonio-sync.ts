import { getFinanceDb } from "../db/finance-db";
import { centsToDecimal } from "./cents-to-decimal";
import {
  createTrakllIncomeTransaction,
  findExistingTrakllIncome,
} from "./finance/trakll-integration";

export interface PatrimonioIncomePayload {
  externalId: string;
  amount: number;
  currency: string;
  date: string;
  concept: string;
  clientName?: string;
  invoiceNumber?: string;
  issueDate?: string;
}

export function buildPatrimonioIncomePayload(input: {
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  totalCents: number;
  currency: string;
  paidAtMs: number;
  issueDateMs: number;
}): PatrimonioIncomePayload {
  const paidDate = new Date(input.paidAtMs).toISOString().slice(0, 10);
  const issueDate = new Date(input.issueDateMs).toISOString().slice(0, 10);
  const clientLabel = input.clientName.trim() || "Client";

  return {
    externalId: input.invoiceId,
    amount: centsToDecimal(input.totalCents),
    currency: input.currency,
    date: paidDate,
    concept: `Invoice ${input.invoiceNumber} · ${clientLabel}`,
    clientName: clientLabel,
    invoiceNumber: input.invoiceNumber,
    issueDate,
  };
}

export function isPatrimonioSyncConfigured(env: Env): boolean {
  return Boolean(env.PATRIMONIO_INTEGRATION_SECRET?.trim() && env.PATRIMONIO_API_URL?.trim());
}

/** Base URL for patrimonio API calls — always ends with `/api`. */
export function resolvePatrimonioApiBase(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/$/, "");
  if (trimmed.endsWith("/api")) return trimmed;
  return `${trimmed}/api`;
}

export function getPatrimonioApiBase(env: Env): string {
  const raw = env.PATRIMONIO_API_URL?.trim();
  if (!raw) throw new Error("PATRIMONIO_API_URL is required for external sync");
  return resolvePatrimonioApiBase(raw);
}

export function resolvePatrimonioIncomeUrl(env: Env): string {
  return `${getPatrimonioApiBase(env)}/integrations/trakll/income`;
}

const PATRIMONIO_CURRENCIES = new Set([
  "USD",
  "EUR",
  "COP",
  "MXN",
  "PYG",
  "VES",
  "ARS",
  "CLP",
  "PEN",
  "BRL",
  "UYU",
  "BOB",
  "CRC",
  "PAB",
  "DOP",
  "GTQ",
]);

export function isPatrimonioCurrency(currency: string): boolean {
  return PATRIMONIO_CURRENCIES.has(currency);
}

function logSyncFailure(detail: Record<string, unknown>): void {
  console.error("[patrimonio-sync] POST failed", detail);
}

/**
 * Outcome of a sync attempt, recorded in the sync_outbox table.
 * `skipped` means the payload can never sync (e.g. unsupported currency) —
 * not an error, but worth surfacing instead of silently dropping.
 */
export type PatrimonioSyncResult =
  | { status: "synced" }
  | { status: "skipped"; reason: string }
  | { status: "failed"; error: string };

/** In-process finance sync — no HTTP subrequest (avoids Cloudflare 1042). */
async function syncFinanceIncomeInternal(
  env: Env,
  payload: PatrimonioIncomePayload,
): Promise<boolean> {
  const userId = env.TRAKLL_INTEGRATION_USER_ID?.trim();
  if (!userId) return false;

  if (!isPatrimonioCurrency(payload.currency)) return false;

  const db = getFinanceDb(env.DB);
  const existing = await findExistingTrakllIncome(
    db,
    userId,
    payload.externalId,
  );
  if (existing?.id) return true;

  try {
    const tx = await createTrakllIncomeTransaction(db, userId, {
      externalId: payload.externalId,
      amount: payload.amount,
      currency: payload.currency as "USD" | "COP" | "EUR",
      date: payload.date,
      concept: payload.concept,
      clientName: payload.clientName,
      invoiceNumber: payload.invoiceNumber,
      issueDate: payload.issueDate,
    });
    return Boolean(tx?.id);
  } catch (err) {
    console.error("[patrimonio-sync] internal finance sync failed", {
      externalId: payload.externalId,
      message: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/**
 * Sync paid invoice to finance. Prefers in-process write when TRAKLL_INTEGRATION_USER_ID
 * is set; falls back to HTTP against external patrimonio during migration.
 */
export async function syncPatrimonioIncomePaid(
  env: Env,
  payload: PatrimonioIncomePayload,
): Promise<PatrimonioSyncResult> {
  if (!isPatrimonioCurrency(payload.currency)) {
    console.warn("[patrimonio-sync] skipped unsupported currency", {
      externalId: payload.externalId,
      currency: payload.currency,
    });
    return {
      status: "skipped",
      reason: `unsupported currency ${payload.currency}`,
    };
  }

  if (await syncFinanceIncomeInternal(env, payload)) {
    return { status: "synced" };
  }

  if (!isPatrimonioSyncConfigured(env)) {
    console.warn(
      "[patrimonio-sync] skipped — set TRAKLL_INTEGRATION_USER_ID or PATRIMONIO_INTEGRATION_SECRET",
      { externalId: payload.externalId },
    );
    return {
      status: "failed",
      error:
        "integration not configured (TRAKLL_INTEGRATION_USER_ID / PATRIMONIO_INTEGRATION_SECRET unset)",
    };
  }

  const url = resolvePatrimonioIncomeUrl(env);
  const headers = {
    "Content-Type": "application/json",
    "X-Integration-Secret": env.PATRIMONIO_INTEGRATION_SECRET!,
  };

  let lastError = "unknown error";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        return { status: "synced" };
      }

      const body = await res.text().catch(() => "");
      const detail: Record<string, unknown> = {
        status: res.status,
        externalId: payload.externalId,
        attempt,
        body: body.slice(0, 500),
      };
      let hint = "";
      if (res.status === 401) {
        hint =
          "Run ./scripts/sync-patrimonio-integration-secrets.sh — PATRIMONIO_INTEGRATION_SECRET must match TRAKLL_INTEGRATION_SECRET";
      } else if (res.status === 405) {
        hint = "PATRIMONIO_API_URL must end with /api";
      }
      if (hint) detail.hint = hint;
      lastError = `HTTP ${res.status}${hint ? ` — ${hint}` : ""}`;

      if (attempt === 0 && (res.status === 401 || res.status >= 500)) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }

      logSyncFailure(detail);
      return { status: "failed", error: lastError };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      console.error("[patrimonio-sync] POST error", {
        externalId: payload.externalId,
        message: lastError,
      });
    }
  }
  return { status: "failed", error: lastError };
}
