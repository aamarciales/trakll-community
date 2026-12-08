import type {
  Invoice,
  InvoiceLineItem,
  ProjectWithClient,
  TimeEntry,
} from "@timeflow/shared";
import { safeFormat } from "../../../lib/safe-format";

export type InvoiceTaxTotals = {
  taxesEnabled: boolean;
  baseCents: number;
  vatPercent: number;
  vatCents: number;
  irpfPercent: number;
  irpfCents: number;
  totalCents: number;
};

export function computeInvoiceTaxTotals(
  invoice: Pick<Invoice, "subtotalCents" | "totalCents" | "taxSnapshot">,
): InvoiceTaxTotals {
  // Historical invoices have no recoverable tax settings. Their stored total
  // stays authoritative; current settings must never invent a tax breakdown.
  const snapshot = invoice.taxSnapshot;
  return {
    taxesEnabled: snapshot?.taxesEnabled ?? false,
    baseCents: invoice.subtotalCents,
    vatPercent: snapshot?.vatPercent ?? 0,
    vatCents: snapshot?.vatCents ?? 0,
    irpfPercent: snapshot?.irpfPercent ?? 0,
    irpfCents: snapshot?.irpfCents ?? 0,
    totalCents: invoice.totalCents,
  };
}

export function formatInvoiceMoney(
  amountCents: number,
  currency: string,
): string {
  const amount = amountCents / 100;
  const isEur = currency === "EUR";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  if (isEur) return `€${formatted}`;
  return `$${formatted}`;
}

export function formatInvoiceHours(seconds: number): string {
  const hours = seconds / 3600;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(hours);
  return `${formatted} h`;
}

export function formatInvoiceRate(rateCents: number, currency: string): string {
  const amount = rateCents / 100;
  const isEur = currency === "EUR";
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  if (isEur) return `€${formatted}/h`;
  return `$${formatted}/h`;
}

export function formatInvoiceDurationDetail(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}

export function formatInvoiceEntryLabel(
  line: InvoiceLineItem,
  entry?: TimeEntry | null,
): string {
  if (!entry) return line.description;
  const day = safeFormat(entry.startedAt, "EEEE, MMM d");
  const label = day.charAt(0).toUpperCase() + day.slice(1);
  const dur = formatInvoiceDurationDetail(line.quantitySeconds);
  return `${label} (${dur}): ${line.description}`;
}

export function resolveInvoiceProjectName(
  lineItems: InvoiceLineItem[],
  entries: TimeEntry[],
  projects: ProjectWithClient[],
): string | null {
  const sourceIds = new Set(
    lineItems
      .map((li) => li.sourceTimeEntryId)
      .filter((id): id is string => id != null),
  );
  if (sourceIds.size === 0) return null;

  const projectIds = new Set<string>();
  for (const entry of entries) {
    if (sourceIds.has(entry.id) && entry.projectId) {
      projectIds.add(entry.projectId);
    }
  }

  if (projectIds.size === 0) return null;
  if (projectIds.size === 1) {
    const id = [...projectIds][0]!;
    return projects.find((p) => p.id === id)?.name ?? null;
  }

  const names = [...projectIds]
    .map((id) => projects.find((p) => p.id === id)?.name)
    .filter((n): n is string => Boolean(n));
  return names.length > 0 ? names.join(", ") : null;
}
