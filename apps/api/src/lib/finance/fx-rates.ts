import {
  type FinanceCurrencyCode,
  type FinanceFxSource,
  getFinanceCurrency,
  isFinanceCurrencyCode,
} from "@timeflow/shared";
import type { FinanceDb } from "../../db/finance-db";

const TRM_API =
  "https://www.datos.gov.co/resource/32sa-8pi3.json?$order=vigenciadesde%20DESC&$limit=1";
const OPEN_ER_API = "https://open.er-api.com/v6/latest/USD";
const MINDICADOR_DOLAR = "https://mindicador.cl/api/dolar";
const FALLBACK_EUR_USD = 1.08;

export interface FxRateQuote {
  currency: FinanceCurrencyCode;
  rate: number;
  source: FinanceFxSource;
  date: string;
  fetchedAt: string;
}

let openErCache: {
  rates: Record<string, number>;
  date: string;
  at: number;
} | null = null;

export async function getUserSecondaryCurrency(
  db: FinanceDb,
  userId: string,
): Promise<FinanceCurrencyCode> {
  const row = await db.query.settings.findFirst({
    where: (s, { eq, and }) =>
      and(eq(s.userId, userId), eq(s.key, "secondaryCurrency")),
  });
  const raw = row?.value;
  const code = typeof raw === "string" ? raw : "COP";
  return isFinanceCurrencyCode(code) ? code : "COP";
}

export async function getUserFxRateOverride(
  db: FinanceDb,
  userId: string,
): Promise<number | undefined> {
  const row = await db.query.settings.findFirst({
    where: (s, { eq, and }) =>
      and(eq(s.userId, userId), eq(s.key, "fxRateOverride")),
  });
  const raw = row?.value;
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? parseFloat(raw)
        : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function fetchOpenErRates(): Promise<{
  rates: Record<string, number>;
  date: string;
} | null> {
  if (openErCache && Date.now() - openErCache.at < 60 * 60 * 1000) {
    return { rates: openErCache.rates, date: openErCache.date };
  }
  try {
    const res = await fetch(OPEN_ER_API);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };
    if (!data.rates) return null;
    const date =
      data.time_last_update_utc?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10);
    openErCache = { rates: data.rates, date, at: Date.now() };
    return { rates: data.rates, date };
  } catch {
    return null;
  }
}

async function fetchBanrepCop(now: string): Promise<FxRateQuote | null> {
  try {
    const res = await fetch(TRM_API);
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{
      valor?: string;
      vigenciadesde?: string;
    }>;
    const parsed = parseFloat(data?.[0]?.valor ?? "");
    if (!Number.isFinite(parsed) || parsed <= 1) return null;
    const date = data[0]?.vigenciadesde?.slice(0, 10) ?? now;
    return {
      currency: "COP",
      rate: parsed,
      source: "banrep",
      date,
      fetchedAt: now,
    };
  } catch {
    return null;
  }
}

async function fetchMindicadorClp(now: string): Promise<FxRateQuote | null> {
  try {
    const res = await fetch(MINDICADOR_DOLAR);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      serie?: Array<{ fecha: string; valor: number }>;
    };
    const latest = data.serie?.[0];
    if (!latest || !Number.isFinite(latest.valor) || latest.valor <= 1)
      return null;
    return {
      currency: "CLP",
      rate: latest.valor,
      source: "mindicador",
      date: latest.fecha?.slice(0, 10) ?? now,
      fetchedAt: now,
    };
  } catch {
    return null;
  }
}

async function fetchFrankfurterUsdTo(
  currency: FinanceCurrencyCode,
  now: string,
): Promise<FxRateQuote | null> {
  try {
    const res = await fetch(
      `https://api.frankfurter.app/latest?from=USD&to=${currency}`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      rates?: Record<string, number>;
      date?: string;
    };
    const parsed = data.rates?.[currency];
    if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed <= 0)
      return null;
    return {
      currency,
      rate: parsed,
      source: "frankfurter",
      date: data.date ?? now,
      fetchedAt: now,
    };
  } catch {
    return null;
  }
}

async function fetchOpenErUsdTo(
  currency: FinanceCurrencyCode,
  now: string,
): Promise<FxRateQuote | null> {
  const bundle = await fetchOpenErRates();
  const parsed = bundle?.rates[currency];
  if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed <= 0)
    return null;
  return {
    currency,
    rate: parsed,
    source: "open_er_api",
    date: bundle?.date ?? now,
    fetchedAt: now,
  };
}

function fallbackQuote(
  currency: FinanceCurrencyCode,
  now: string,
): FxRateQuote {
  return {
    currency,
    rate: getFinanceCurrency(currency).fallbackUsdRate,
    source: "manual",
    date: now,
    fetchedAt: now,
  };
}

/** Fetch daily USD→local rate from the best available source for the currency. */
export async function fetchSecondaryRateQuote(
  currency: FinanceCurrencyCode,
): Promise<FxRateQuote> {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (currency === "USD") {
    return { currency, rate: 1, source: "manual", date: today, fetchedAt: now };
  }

  if (currency === "COP") {
    return (await fetchBanrepCop(today)) ?? fallbackQuote(currency, today);
  }

  if (currency === "CLP") {
    return (
      (await fetchMindicadorClp(today)) ??
      (await fetchOpenErUsdTo(currency, today)) ??
      fallbackQuote(currency, today)
    );
  }

  const meta = getFinanceCurrency(currency);
  if (meta.fxSource === "frankfurter") {
    return (
      (await fetchFrankfurterUsdTo(currency, today)) ??
      (await fetchOpenErUsdTo(currency, today)) ??
      fallbackQuote(currency, today)
    );
  }

  if (meta.fxSource === "open_er_api") {
    return (
      (await fetchOpenErUsdTo(currency, today)) ??
      fallbackQuote(currency, today)
    );
  }

  return fallbackQuote(currency, today);
}

export async function fetchSecondaryRate(
  currency: FinanceCurrencyCode,
): Promise<number> {
  return (await fetchSecondaryRateQuote(currency)).rate;
}

async function fetchEurToUsd(): Promise<number> {
  try {
    const res = await fetch(
      "https://api.frankfurter.app/latest?from=EUR&to=USD",
    );
    if (!res.ok) return FALLBACK_EUR_USD;
    const data = (await res.json()) as { rates?: { USD?: number } };
    const parsed = data?.rates?.USD;
    return typeof parsed === "number" && Number.isFinite(parsed)
      ? parsed
      : FALLBACK_EUR_USD;
  } catch {
    return FALLBACK_EUR_USD;
  }
}

export async function fetchExchangeRatesForUser(
  db: FinanceDb,
  userId: string,
): Promise<{
  trm: number;
  eurToUsd: number;
  secondaryCurrency: FinanceCurrencyCode;
}> {
  const secondaryCurrency = await getUserSecondaryCurrency(db, userId);
  const override = await getUserFxRateOverride(db, userId);
  const [quote, eurToUsd] = await Promise.all([
    fetchSecondaryRateQuote(secondaryCurrency),
    fetchEurToUsd(),
  ]);
  const trm = override ?? quote.rate;
  return { trm, eurToUsd, secondaryCurrency };
}

export async function resolveFxRateForUser(
  db: FinanceDb,
  userId: string,
  currency?: string,
): Promise<FxRateQuote & { eurToUsd: number; isManualOverride: boolean }> {
  const secondaryCurrency =
    currency && isFinanceCurrencyCode(currency)
      ? currency
      : await getUserSecondaryCurrency(db, userId);
  const override = await getUserFxRateOverride(db, userId);
  const [quote, eurToUsd] = await Promise.all([
    fetchSecondaryRateQuote(secondaryCurrency),
    fetchEurToUsd(),
  ]);

  const isManualOverride = Boolean(override && override > 0);
  return {
    ...quote,
    rate: isManualOverride ? override! : quote.rate,
    source: isManualOverride ? "manual" : quote.source,
    eurToUsd,
    isManualOverride,
  };
}
