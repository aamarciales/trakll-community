import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, CheckCircle2, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { Button } from "@finance/components/ui/button";
import { Money } from "@finance/components/common/Money";
import { useApi } from "@finance/lib/api";
import { financeKeys } from "@finance/lib/query-keys";
import type { ReconciliationOverview } from "@finance/types/domain";
import { useT } from "../../../lib/i18n";

export default function ReconciliationPage() {
  const f = useT().finance;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({
    queryKey: financeKeys.reconciliation,
    queryFn: () => api.get<ReconciliationOverview>("/reconciliation"),
  });
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: financeKeys.reconciliation }),
      queryClient.invalidateQueries({ queryKey: financeKeys.transactions }),
      queryClient.invalidateQueries({ queryKey: financeKeys.accounts }),
    ]);
  };
  const update = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      api.patch(`/reconciliation/transactions/${id}`, { status }),
    onSuccess: async () => {
      await refresh();
      toast.success(f.toasts.reconciliationUpdated);
    },
    onError: () => toast.error(f.toasts.reconciliationError),
  });
  const transfer = useMutation({
    mutationFn: ({
      source,
      destination,
    }: {
      source: number;
      destination: number;
    }) =>
      api.post("/reconciliation/transfer-matches", {
        sourceTransactionId: source,
        destinationTransactionId: destination,
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(f.toasts.reconciliationUpdated);
    },
    onError: () => toast.error(f.toasts.reconciliationError),
  });
  const closeStatement = useMutation({
    mutationFn: (id: string) =>
      api.post(`/statement-imports/${id}/reconcile`, {}),
    onSuccess: async () => {
      await refresh();
      toast.success(f.toasts.reconciliationUpdated);
    },
    onError: () => toast.error(f.toasts.reconciliationError),
  });

  const accountById = new Map(
    (data?.accounts ?? []).map((account) => [account.id, account]),
  );
  return (
    <>
      <PageHeader
        title={f.reconciliation.title}
        subtitle={f.reconciliation.subtitle}
      />
      <div className="space-y-8">
        <section className="space-y-3">
          <h2 className="pt-section-heading">{f.reconciliation.pending}</h2>
          {isPending ? (
            <p className="text-[13px] text-text-muted">{f.common.loading}</p>
          ) : (data?.pending.length ?? 0) === 0 ? (
            <div className="pt-panel p-8 text-center text-[13px] text-text-muted">
              <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-success" />
              {f.reconciliation.noPending}
            </div>
          ) : (
            <div className="overflow-hidden pt-panel">
              {(data?.pending ?? []).map((transaction) => {
                const account = transaction.accountId
                  ? accountById.get(transaction.accountId)
                  : undefined;
                return (
                  <div
                    key={transaction.id}
                    className="flex flex-col gap-3 border-b border-border p-4 last:border-0 lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">
                        {transaction.concept}
                      </p>
                      <p className="mt-1 text-[11px] text-text-faint">
                        {transaction.date} · {account?.name ?? f.common.unnamed}
                      </p>
                    </div>
                    <Money
                      amount={transaction.amount}
                      currency={transaction.currency}
                      className="font-mono text-sm tabular-nums"
                    />
                    <div className="flex flex-wrap gap-2">
                      {transaction.transferCandidateId && transaction.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5"
                          onClick={() =>
                            transfer.mutate(
                              transaction.flowDirection === "inflow"
                                ? {
                                    source: transaction.transferCandidateId!,
                                    destination: transaction.id!,
                                  }
                                : {
                                    source: transaction.id!,
                                    destination:
                                      transaction.transferCandidateId!,
                                  },
                            )
                          }
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          {f.reconciliation.confirmTransfer}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          update.mutate({
                            id: transaction.id!,
                            status: "duplicate",
                          })
                        }
                      >
                        {f.reconciliation.markDuplicate}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          update.mutate({
                            id: transaction.id!,
                            status: "ignored",
                          })
                        }
                      >
                        {f.reconciliation.ignore}
                      </Button>
                      <Button
                        size="sm"
                        onClick={() =>
                          update.mutate({
                            id: transaction.id!,
                            status: "reconciled",
                          })
                        }
                      >
                        {f.reconciliation.reconcile}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="pt-section-heading">{f.reconciliation.statements}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(data?.imports ?? []).map((statement) => (
              <article key={statement.id} className="pt-panel p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-2">
                    <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium">
                        {statement.fileName}
                      </p>
                      <p className="mt-1 text-[11px] text-text-faint">
                        {statement.periodStart} — {statement.periodEnd}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-surface-2 px-2 py-1 text-[10px] uppercase tracking-wide text-text-muted">
                    {f.reconciliation[statement.status]}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <dt className="text-text-faint">
                      {f.reconciliation.pending}
                    </dt>
                    <dd className="mt-1 font-mono text-sm tabular-nums">
                      {statement.pendingCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-faint">
                      {f.reconciliation.difference}
                    </dt>
                    <dd className="mt-1">
                      <Money
                        amount={statement.difference}
                        currency={statement.currency}
                        className="font-mono text-sm tabular-nums"
                      />
                    </dd>
                  </div>
                </dl>
                {statement.status === "imported" &&
                  statement.pendingCount === 0 &&
                  Math.abs(statement.difference) <= 0.01 && (
                    <Button
                      className="mt-4 w-full"
                      size="sm"
                      onClick={() => closeStatement.mutate(statement.id)}
                    >
                      {f.reconciliation.closeStatement}
                    </Button>
                  )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
