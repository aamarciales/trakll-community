import { ChevronRight, Settings2, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@finance/components/ui/dialog";
import "@finance/components/tithe/tithe-page.css";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { titheCents } from "@timeflow/shared";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Button } from "@finance/components/ui/button";
import { useSettings } from "@finance/hooks/useSettings";
import { useApi } from "@finance/lib/api";
import { useTRM } from "@finance/hooks/useTRM";
import {
  useTitheCommitments,
  type EnrichedTitheCommitment,
} from "@finance/hooks/useTitheCommitments";
import { ComplianceChart } from "@finance/components/tithe/ComplianceChart";
import { TithePaymentDialog } from "@finance/components/tithe/TithePaymentDialog";
import { TitheDistributionDialog } from "@finance/components/tithe/TitheDistributionDialog";
import { TitheSummarySection } from "@finance/components/tithe/TitheSummarySection";
import { TitheCommitmentTable } from "@finance/components/tithe/TitheCommitmentTables";
import { TitheUnlinkedSection } from "@finance/components/tithe/TitheUnlinkedSection";
import { TithePaymentHistory } from "@finance/components/tithe/TithePaymentHistory";
import { TitheConfigSection } from "@finance/components/tithe/TitheConfigSection";
import { FinanceConfirmDialog } from "@finance/components/ui/confirm-dialog";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useT, fmt } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";
import type { Category } from "@finance/types/domain";

export default function TithePage() {
  const f = useT().finance;
  const ft = f.tithe;
  const { settings, setSetting } = useSettings();
  const { trm } = useTRM();
  const api = useApi();
  const queryClient = useQueryClient();
  const {
    commitments,
    payments,
    funding,
    fundingError,
    monthlyCompliance,
    loading,
    error,
    distributePayment,
    deletePayment,
    deleteCommitment,
    registerPayment,
  } = useTitheCommitments();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showPaid, setShowPaid] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [distributionId, setDistributionId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<EnrichedTitheCommitment | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const { data: categories = [] } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
  });
  const unpaid = commitments.filter((cm) => cm.status !== "paid");
  const availableFunding = funding.filter((s) => s.availableCents > 0);
  const selected = unpaid.filter((cm) => selectedIds.has(cm.id!));
  const source = funding.find((s) => s.transactionId === distributionId);
  const titheConfig = settings?.titheConfig;

  if (loading || !settings)
    return (
      <>
        <PageHeader title={ft.title} />
        <p className="py-10 text-center text-text-muted">{f.common.loading}</p>
      </>
    );
  if (!isTitheEnabled(settings))
    return (
      <>
        <PageHeader title={ft.title} subtitle={ft.disabledSubtitle} />
        <p className="py-4">{ft.disabledBody}</p>
        <Link to="/finance/settings" className="text-brand">
          {ft.openSettings}
        </Link>
      </>
    );
  if (error || fundingError)
    return (
      <>
        <PageHeader title={ft.title} />
        <p role="alert" className="py-4 text-danger-strong">
          {ft.loadError}
        </p>
        <Button
          onClick={() => {
            void queryClient.invalidateQueries({
              queryKey: financeKeys.titheCommitments,
            });
            void queryClient.invalidateQueries({
              queryKey: financeKeys.tithePayments,
            });
            void queryClient.invalidateQueries({
              queryKey: financeKeys.titheFunding,
            });
          }}
        >
          {ft.retry}
        </Button>
      </>
    );

  return (
    <>
      <div className="tithe-workspace">
        <PageHeader
          title={ft.title}
          subtitle={ft.workspaceHint}
          actions={
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => setPaymentOpen(true)}
            >
              <Plus className="h-4 w-4 mr-2" />
              {ft.recordPaymentTitle}
            </Button>
          }
        />
        <TitheSummarySection
          totalPendingWithDebt={
            unpaid.reduce(
              (s, cm) =>
                s +
                Math.max(
                  0,
                  titheCents(cm.totalAmount) - titheCents(cm.amountPaidUsd),
                ),
              0,
            ) / 100
          }
          pendingCount={unpaid.length}
          totalPaid={
            funding.reduce((s, p) => s + p.amountUsdCents, 0) / 100 +
            payments
              .filter((p) => p.transactionId === null)
              .reduce((s, p) => s + p.amountUsd, 0)
          }
          trm={trm}
        />

        <div className="tithe-layout">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div
                className="inline-flex rounded-[var(--radius-btn)] bg-surface-2 p-1"
                aria-label={ft.commitments}
              >
                <button
                  className="tithe-view-button"
                  aria-pressed={!showPaid}
                  onClick={() => setShowPaid(false)}
                >
                  {ft.pendingStatus}
                  <span className="ml-2 text-xs text-text-muted tabular-nums">
                    {unpaid.length}
                  </span>
                </button>
                <button
                  className="tithe-view-button"
                  aria-pressed={showPaid}
                  onClick={() => setShowPaid(true)}
                >
                  {ft.showPaid}
                </button>
              </div>
            </div>
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  {showPaid ? ft.paymentHistory : ft.pendingCommitments}
                </h2>
                <p className="text-xs text-text-muted mt-1">
                  {showPaid ? ft.historyHint : ft.pendingListHint}
                </p>
              </div>
              {!showPaid && !!unpaid.length && (
                <span className="tithe-amount-heading text-xs text-text-muted shrink-0 pb-0.5">
                  {ft.toCover}
                </span>
              )}
            </div>
            {showPaid ? (
              <>
                <TithePaymentHistory
                  payments={payments}
                  deletePending={deletePayment.isPending}
                  onDeletePayment={setDeletePaymentId}
                />
                {!!commitments.filter((cm) => cm.status === "paid").length && (
                  <details className="tithe-disclosure mt-4">
                    <summary className="text-sm text-text-muted">
                      <ChevronRight className="tithe-chevron h-4 w-4" />
                      {ft.paidCommitments}
                    </summary>
                    <TitheCommitmentTable
                      commitments={commitments.filter(
                        (cm) => cm.status === "paid",
                      )}
                      selectedIds={new Set()}
                      onToggle={() => {}}
                      onDelete={setDeleteTarget}
                      paid
                    />
                  </details>
                )}
              </>
            ) : (
              <TitheCommitmentTable
                commitments={unpaid}
                selectedIds={selectedIds}
                onToggle={(id) =>
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    if (next.has(id)) next.delete(id);
                    else next.add(id);
                    return next;
                  })
                }
                onDelete={setDeleteTarget}
              />
            )}
            {!showPaid && selected.length > 0 && (
              <div className="tithe-selection" role="status">
                <div>
                  <p className="text-sm font-medium">
                    {fmt(ft.selectionCount, { count: selected.length })}
                  </p>
                  <p className="text-xs text-text-muted font-mono mt-0.5">
                    USD{" "}
                    {(
                      selected.reduce(
                        (sum, cm) =>
                          sum +
                          Math.max(
                            0,
                            titheCents(cm.totalAmount) -
                              titheCents(cm.amountPaidUsd),
                          ),
                        0,
                      ) / 100
                    ).toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    className="min-h-11"
                    onClick={() => setSelectedIds(new Set())}
                  >
                    {ft.clearSelection}
                  </Button>
                  {availableFunding.length === 1 ? (
                    <Button
                      className="min-h-11"
                      onClick={() =>
                        setDistributionId(availableFunding[0]!.transactionId)
                      }
                    >
                      {ft.distributePayment}
                    </Button>
                  ) : availableFunding.length > 1 ? (
                    <a
                      className="inline-flex min-h-11 items-center rounded-[var(--radius-btn)] bg-brand px-3 text-sm text-white"
                      href="#tithe-unlinked"
                    >
                      {ft.chooseTransaction}
                    </a>
                  ) : (
                    <Button
                      className="min-h-11"
                      onClick={() => setPaymentOpen(true)}
                    >
                      {ft.recordPaymentTitle}
                    </Button>
                  )}
                </div>
              </div>
            )}
            {!unpaid.length && !showPaid && (
              <div className="mt-4 text-xs text-text-muted">
                <Button
                  variant="outline"
                  disabled={generating}
                  onClick={async () => {
                    setGenerating(true);
                    try {
                      const result = await api.post<{ created: number }>(
                        "/admin/generate-commitments",
                        {},
                      );
                      await queryClient.invalidateQueries({
                        queryKey: financeKeys.titheCommitments,
                      });
                      toast.success(
                        fmt(f.toasts.titheGenerated, { count: result.created }),
                      );
                    } catch (e) {
                      toast.error(
                        e instanceof Error
                          ? e.message
                          : f.toasts.titheGenerateError,
                      );
                    } finally {
                      setGenerating(false);
                    }
                  }}
                >
                  {generating ? ft.generating : ft.generateFromIncome}
                </Button>
              </div>
            )}
          </div>
          <aside className="tithe-sidebar space-y-4">
            <TitheUnlinkedSection
              sources={funding}
              onDistribute={setDistributionId}
            />
            <div className="tithe-sidebar-secondary space-y-3">
              {!!monthlyCompliance.length && (
                <details className="tithe-panel tithe-disclosure">
                  <summary className="text-sm font-medium">
                    <ChevronRight className="tithe-chevron h-4 w-4 text-text-muted" />
                    {ft.monthlyCompliance}
                  </summary>
                  <div className="px-3 pb-4">
                    <ComplianceChart data={monthlyCompliance} />
                  </div>
                </details>
              )}
              <button
                className="w-full flex min-h-11 items-center gap-2 px-4 text-sm text-text-muted hover:text-text"
                onClick={() => setConfigOpen(true)}
              >
                <Settings2 className="h-4 w-4" />
                {ft.configSection}
                <ChevronRight className="ml-auto h-4 w-4" />
              </button>
            </div>
          </aside>
        </div>
      </div>
      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{ft.configSection}</DialogTitle>
            <DialogDescription>{ft.configHint}</DialogDescription>
          </DialogHeader>
          <TitheConfigSection
            incomeCategories={categories.filter((cat) => cat.type === "income")}
            titheConfig={titheConfig}
            onSave={(config) => setSetting("titheConfig", config)}
          />
        </DialogContent>
      </Dialog>
      {source && (
        <TitheDistributionDialog
          key={`${source.transactionId}:${source.allocatedCents}`}
          source={source}
          commitments={commitments}
          initialSelectedIds={selectedIds}
          pending={distributePayment.isPending}
          onClose={() => setDistributionId(null)}
          onSubmit={async (data) => {
            await distributePayment.mutateAsync(data);
            setSelectedIds(new Set());
            toast.success(ft.distributionSaved);
          }}
        />
      )}
      <TithePaymentDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        commitments={selected}
        trm={trm}
        secondaryCurrency={settings.secondaryCurrency ?? "COP"}
        destination={titheConfig?.destination ?? ft.defaultDestination}
        isPending={registerPayment.isPending}
        onSubmit={async (data) => {
          try {
            const result = await registerPayment.mutateAsync(data);
            toast.success(f.toasts.tithePaymentRecorded);
            setDistributionId(result.transactionId);
          } catch (e) {
            toast.error(
              e instanceof Error ? e.message : f.toasts.tithePaymentError,
            );
            throw e;
          }
        }}
      />
      <FinanceConfirmDialog
        open={deleteTarget !== null}
        title={ft.deleteCommitment}
        message={ft.deleteCommitmentConfirm}
        destructive
        loading={deleteCommitment.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget?.id) return;
          try {
            await deleteCommitment.mutateAsync(deleteTarget.id);
            setDeleteTarget(null);
          } catch (e) {
            toast.error(
              e instanceof Error ? e.message : f.toasts.titheDeleteError,
            );
          }
        }}
      />
      <FinanceConfirmDialog
        open={deletePaymentId !== null}
        title={ft.deletePayment}
        message={ft.deletePaymentConfirm}
        destructive
        loading={deletePayment.isPending}
        onClose={() => setDeletePaymentId(null)}
        onConfirm={async () => {
          if (deletePaymentId === null) return;
          try {
            await deletePayment.mutateAsync(deletePaymentId);
            setDeletePaymentId(null);
          } catch (e) {
            toast.error(
              e instanceof Error ? e.message : f.toasts.titheDeleteError,
            );
          }
        }}
      />
    </>
  );
}
