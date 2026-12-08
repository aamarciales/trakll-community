import type { TimeEntry } from "@timeflow/shared";
import { t } from "../../../lib/i18n";

export type EntryEditPolicy = {
  locked: boolean;
  draftInvoiced: boolean;
  sentInvoiced: boolean;
  bannerMessage: string | null;
  confirmMessage: string | null;
};

export function entryEditPolicy(entry: TimeEntry | null): EntryEditPolicy {
  if (!entry?.invoicedAt) {
    return {
      locked: false,
      draftInvoiced: false,
      sentInvoiced: false,
      bannerMessage: null,
      confirmMessage: null,
    };
  }

  const status = entry.invoiceStatus ?? "draft";
  if (status === "sent" || status === "paid") {
    return {
      locked: true,
      draftInvoiced: false,
      sentInvoiced: true,
      bannerMessage: t.timer.invoicedSentWarning,
      confirmMessage: t.timer.invoicedSentConfirm,
    };
  }

  return {
    locked: false,
    draftInvoiced: true,
    sentInvoiced: false,
    bannerMessage: t.timer.invoicedDraftHint,
    confirmMessage: null,
  };
}
