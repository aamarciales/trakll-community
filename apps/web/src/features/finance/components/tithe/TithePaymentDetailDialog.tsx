import { useState } from "react";
import { Paperclip } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { AuthenticatedAttachment } from "@finance/components/common/AuthenticatedAttachment";
import { useTithePaymentDetail } from "@finance/hooks/useTitheCommitments";
import { useT, fmt } from "../../../../lib/i18n";

function amount(cents: number, currency = "USD") {
  return `${currency} ${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function SupportingDocuments({
  paths,
  title,
}: {
  paths: string[];
  title: string;
}) {
  const t = useT().finance.tithe;
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="mt-3">
      <h4 className="text-sm font-medium">{title}</h4>
      {!paths.length ? (
        <p className="mt-1 text-sm text-text-muted">
          {t.noSupportingDocuments}
        </p>
      ) : (
        <>
          <Button
            className="mt-2 min-h-11"
            variant="outline"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <Paperclip className="h-4 w-4" />
            {expanded
              ? t.hideSupportingDocuments
              : fmt(t.viewSupportingDocuments, { count: paths.length })}
          </Button>
          {expanded && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {paths.map((path, i) => (
                <div
                  key={path}
                  className="overflow-hidden rounded-[var(--radius-btn)] border border-border"
                >
                  <p className="px-3 py-2 text-xs text-text-muted">
                    {fmt(t.supportingDocumentNumber, { number: i + 1 })}
                  </p>
                  <AuthenticatedAttachment url={path} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function TithePaymentDetailDialog({
  paymentId,
  title,
  onClose,
}: {
  paymentId: number;
  title: string;
  onClose: () => void;
}) {
  const { tithe: t, common: c } = useT().finance;
  const { data, isPending, isError, refetch } =
    useTithePaymentDetail(paymentId);
  const transaction = data?.transaction;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-3xl max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.paymentDetail}</DialogTitle>
          <DialogDescription>{t.paymentDetailHint}</DialogDescription>
        </DialogHeader>
        {isPending ? (
          <p className="py-8 text-text-muted" role="status">
            {c.loading}
          </p>
        ) : isError || !data ? (
          <div role="alert">
            <p className="text-danger-strong">{t.paymentDetailError}</p>
            <Button
              className="mt-3"
              variant="outline"
              onClick={() => void refetch()}
            >
              {t.retry}
            </Button>
          </div>
        ) : (
          <div className="grid gap-6">
            <section>
              <h3 className="text-lg font-semibold break-words">
                {transaction?.concept || title}
              </h3>
              <p className="mt-1 text-sm text-text-muted">
                {transaction?.date ?? data.payment.date}
              </p>
              <div className="mt-3 rounded-[var(--radius-btn)] bg-surface-2 p-4">
                <p className="text-xs text-text-muted">{t.amountGiven}</p>
                <p className="font-mono text-xl mt-1">
                  {transaction
                    ? amount(transaction.amountCents, transaction.currency)
                    : amount(Math.round(data.payment.amountUsd * 100))}
                </p>
                {transaction && transaction.currency !== "USD" && (
                  <p className="font-mono text-sm text-text-muted mt-1">
                    {t.recordedEquivalent}:{" "}
                    {amount(Math.round(data.payment.amountUsd * 100))}
                  </p>
                )}
                {data.funding && data.funding.availableCents > 0 && (
                  <p className="font-mono text-sm mt-3">
                    {t.availableToDistribute}:{" "}
                    {amount(data.funding.availableCents, data.funding.currency)}
                  </p>
                )}
              </div>
              {transaction ? (
                <dl className="grid grid-cols-2 gap-3 mt-4 text-sm">
                  <div>
                    <dt className="text-text-muted">{t.paymentAccount}</dt>
                    <dd>{transaction.accountName ?? t.notRecorded}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t.paymentCategory}</dt>
                    <dd>{transaction.categoryName ?? t.notRecorded}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">{t.settlementRate}</dt>
                    <dd className="font-mono">
                      {(
                        transaction.amountCents /
                        Math.round(data.payment.amountUsd * 100)
                      ).toLocaleString(undefined, {
                        maximumFractionDigits: 4,
                      })}{" "}
                      {transaction.currency}/USD
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-text-muted">
                  {t.originalTransactionMissing}
                </p>
              )}
              {transaction?.notes && (
                <div className="mt-4">
                  <h4 className="text-sm font-medium">{t.transactionNotes}</h4>
                  <p className="mt-1 text-sm whitespace-pre-wrap break-words">
                    {transaction.notes}
                  </p>
                </div>
              )}
              {data.payment.notes &&
                data.payment.notes !== transaction?.notes && (
                  <div className="mt-3">
                    <h4 className="text-sm font-medium">{t.paymentNotes}</h4>
                    <p className="mt-1 text-sm whitespace-pre-wrap break-words">
                      {data.payment.notes}
                    </p>
                  </div>
                )}
              <SupportingDocuments
                paths={data.attachments}
                title={t.paymentSupportingDocuments}
              />
            </section>
            <section>
              <h3 className="text-base font-semibold">{t.fundedCommitments}</h3>
              {!data.commitments.length && (
                <p className="mt-2 text-sm text-text-muted">
                  {t.noCommitmentDetails}
                </p>
              )}
              <div className="mt-3 grid gap-3">
                {data.commitments.map((cm) => (
                  <article
                    key={cm.id}
                    className="rounded-[var(--radius-btn)] border border-border p-4"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-semibold">
                          {cm.concept || t.historicalCommitment}
                        </h4>
                        <p className="text-xs text-text-muted mt-1">
                          {cm.date}
                        </p>
                      </div>
                      <span
                        className={
                          cm.status === "paid"
                            ? "text-rec"
                            : cm.status === "partial"
                              ? "text-gold"
                              : "text-text-muted"
                        }
                      >
                        {cm.status === "paid"
                          ? t.paid
                          : cm.status === "partial"
                            ? t.partialStatus
                            : t.pendingStatus}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-text-muted font-mono">
                      {t.income}:{" "}
                      {amount(cm.incomeAmountCents, cm.incomeCurrency)} ·{" "}
                      {cm.tithePercent}% + {cm.offeringPercent}%
                    </p>
                    <dl className="grid gap-3 sm:grid-cols-3 mt-3 text-sm">
                      <div>
                        <dt className="text-text-muted">{t.fromThisPayment}</dt>
                        <dd className="font-mono mt-1">
                          {cm.allocatedOriginalCents !== null &&
                          data.payment.currency
                            ? amount(
                                cm.allocatedOriginalCents,
                                data.payment.currency,
                              )
                            : amount(cm.allocatedUsdCents)}
                        </dd>
                        {cm.allocatedOriginalCents !== null &&
                          data.payment.currency !== "USD" && (
                            <dd className="font-mono text-xs text-text-muted">
                              {amount(cm.allocatedUsdCents)}
                            </dd>
                          )}
                      </div>
                      <div>
                        <dt className="text-text-muted">{t.committed}</dt>
                        <dd className="font-mono mt-1">
                          {amount(cm.totalUsdCents)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-text-muted">
                          {t.currentRemaining}
                        </dt>
                        <dd className="font-mono mt-1">
                          {amount(cm.remainingUsdCents)}
                        </dd>
                      </div>
                    </dl>
                    {cm.allocatedOriginalCents === null &&
                      data.payment.currency !== "USD" && (
                        <p className="mt-2 text-xs text-text-muted">
                          {t.legacyAllocationHint}
                        </p>
                      )}
                    {cm.incomeTransactionId === null && (
                      <p className="mt-2 text-xs text-text-muted">
                        {t.originalIncomeMissing}
                      </p>
                    )}
                    <SupportingDocuments
                      paths={cm.attachments}
                      title={t.incomeSupportingDocuments}
                    />
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
