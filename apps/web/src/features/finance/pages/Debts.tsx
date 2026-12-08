import { useState, useMemo } from "react";
import { format, parseISO } from "date-fns";
import { displayLocale } from "../lib/locale";
import { Plus, Trash2, Pencil, CreditCard, HandCoins } from "lucide-react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { EmptyState } from "@finance/components/common/EmptyState";
import { Money } from "@finance/components/common/Money";
import { Badge } from "@finance/components/common/Badge";
import { Button } from "@finance/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@finance/components/ui/alert-dialog";
import { DebtFormDialog } from "@finance/components/debts/DebtFormDialog";
import { DebtPaymentDialog } from "@finance/components/debts/DebtPaymentDialog";
import { useDebts, type DebtFormData } from "@finance/hooks/useDebts";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import type { Debt, DebtType } from "@finance/types/domain";
import { useT, fmt } from "../../../lib/i18n";

const DEBT_TYPE_BADGE: Record<
  DebtType,
  "danger" | "warm" | "gray" | "info" | "gold"
> = {
  credit_card: "danger",
  personal_loan: "warm",
  family_loan: "gray",
  mortgage: "info",
  other: "gold",
};

export default function DebtsPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const { trm, secondaryCurrency } = useFxRates();
  const { eurToUsd } = useForex();
  const rates = useMemo(
    (): FinanceFxContext => ({ trm, eurToUsd, secondaryCurrency }),
    [trm, eurToUsd, secondaryCurrency],
  );

  const { debts, loading, addDebt, updateDebt, deleteDebt, registerPayment } =
    useDebts(rates);
  const [formOpen, setFormOpen] = useState(false);
  const [editDebt, setEditDebt] = useState<Debt | null>(null);
  const [payDebt, setPayDebt] = useState<Debt | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null);

  const DEBT_TYPE_LABELS: Record<DebtType, string> = {
    credit_card: f.debts.types.credit_card,
    personal_loan: f.debts.types.personal_loan,
    family_loan: f.debts.types.family_loan,
    mortgage: f.debts.types.mortgage,
    other: f.debts.types.other,
  };

  async function handleCreate(data: DebtFormData) {
    await addDebt(data);
  }

  async function handleEdit(data: DebtFormData) {
    if (!editDebt?.id) return;
    await updateDebt(editDebt.id, data);
    setEditDebt(null);
  }

  async function handleDelete() {
    if (!deleteTarget?.id) return;
    await deleteDebt(deleteTarget.id);
    setDeleteTarget(null);
  }

  const activeDebts = debts.filter((d) => !d.isPaid);
  const paidDebts = debts.filter((d) => d.isPaid);

  return (
    <>
      <PageHeader
        title={f.debts.title}
        subtitle={f.debts.subtitle}
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            {f.debts.new}
          </Button>
        }
      />

      {loading ? (
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      ) : debts.length === 0 ? (
        <EmptyState
          title={f.debts.noDebts}
          description={f.debts.noDebtsHint}
          icon={<CreditCard className="h-8 w-8 text-text-faint" />}
          action={
            <Button onClick={() => setFormOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> {f.debts.addDebt}
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {activeDebts.length > 0 && (
            <div>
              <h3 className="mb-3 pt-section-heading">
                {fmt(f.debts.activeSection, { count: activeDebts.length })}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeDebts.map((debt) => (
                  <DebtCard
                    key={debt.id}
                    debt={debt}
                    onEdit={() => setEditDebt(debt)}
                    onDelete={() => setDeleteTarget(debt)}
                    onPay={() => setPayDebt(debt)}
                    debtTypeLabels={DEBT_TYPE_LABELS}
                    f={f}
                  />
                ))}
              </div>
            </div>
          )}

          {paidDebts.length > 0 && (
            <div>
              <h3 className="mb-3 pt-section-heading">
                {fmt(f.debts.paidOffSection, { count: paidDebts.length })}
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {paidDebts.map((debt) => (
                  <DebtCard
                    key={debt.id}
                    debt={debt}
                    onEdit={() => setEditDebt(debt)}
                    onDelete={() => setDeleteTarget(debt)}
                    onPay={() => {}}
                    debtTypeLabels={DEBT_TYPE_LABELS}
                    f={f}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <DebtFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
      />

      <DebtFormDialog
        open={!!editDebt}
        onOpenChange={(open) => {
          if (!open) setEditDebt(null);
        }}
        onSubmit={handleEdit}
        editDebt={editDebt ?? undefined}
      />

      {payDebt && (
        <DebtPaymentDialog
          open={!!payDebt}
          onOpenChange={(open) => {
            if (!open) setPayDebt(null);
          }}
          debt={payDebt}
          onPay={registerPayment}
        />
      )}

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fmt(f.debts.deleteTitleNamed, {
                name: deleteTarget?.name ?? "",
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {f.debts.deleteBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>
              {c.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DebtCard({
  debt,
  onEdit,
  onDelete,
  onPay,
  debtTypeLabels,
  f,
}: {
  debt: Debt;
  onEdit: () => void;
  onDelete: () => void;
  onPay: () => void;
  debtTypeLabels: Record<DebtType, string>;
  f: ReturnType<typeof useT>["finance"];
}) {
  const c = f.common;
  const progress =
    debt.originalAmount > 0
      ? Math.min(
          100,
          ((debt.originalAmount - debt.currentBalance) / debt.originalAmount) *
            100,
        )
      : 0;

  let nextPaymentLabel = "";
  if (debt.nextPaymentDate) {
    const d = parseISO(debt.nextPaymentDate);
    if (!isNaN(d.getTime()))
      nextPaymentLabel = format(d, "dd MMM yyyy", { locale: displayLocale });
  }

  return (
    <div
      className={`group pt-panel p-5 transition-colors hover:bg-surface-2/40 ${debt.isPaid ? "opacity-60" : ""}`}
    >
      <div className="mb-3 flex items-start justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-medium">{debt.name}</span>
            {debt.isPaid && <Badge tone="green">{f.debts.paidOff}</Badge>}
          </div>
          <div className="text-[12px] text-text-muted">{debt.creditor}</div>
        </div>
        <div className="flex shrink-0 gap-1">
          <Badge tone={DEBT_TYPE_BADGE[debt.type]}>
            {debtTypeLabels[debt.type]}
          </Badge>
        </div>
      </div>

      <div className="mb-3">
        <div className="h-2 rounded-full bg-surface-2">
          <div
            className="h-2 rounded-full transition-all"
            style={{
              width: `${progress}%`,
              backgroundColor: debt.isPaid ? "var(--brand)" : "var(--warm)",
            }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[12px] text-text-muted">
          <span>{fmt(f.debts.percentPaid, { pct: progress.toFixed(0) })}</span>
          {debt.totalInstallments != null && (
            <span>
              {fmt(f.debts.installment, {
                paid: debt.paidInstallments ?? 0,
                total: debt.totalInstallments,
              })}
            </span>
          )}
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-text-muted">{f.debts.balance}</span>
          <Money
            amount={debt.currentBalance}
            currency={debt.currency}
            variant="inline"
            className="font-mono font-medium"
          />
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-text-muted">{f.debts.original}</span>
          <span className="font-mono text-text-muted">
            <Money
              amount={debt.originalAmount}
              currency={debt.currency}
              variant="inline"
            />
          </span>
        </div>
        {debt.interestRate > 0 && (
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-text-muted">{f.debts.interest}</span>
            <span className="font-mono">{debt.interestRate}% EA</span>
          </div>
        )}
        {nextPaymentLabel && !debt.isPaid && (
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-text-muted">{f.debts.nextPayment}</span>
            <span className="font-mono text-[12px]">{nextPaymentLabel}</span>
          </div>
        )}
      </div>

      {!debt.isPaid && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="flex-1 gap-1.5 h-9"
            onClick={onPay}
          >
            <HandCoins className="h-4 w-4" /> {f.debts.payInstallment}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={onEdit}
            aria-label={c.edit}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 text-danger-strong hover:text-danger-strong"
            onClick={onDelete}
            aria-label={c.delete}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
