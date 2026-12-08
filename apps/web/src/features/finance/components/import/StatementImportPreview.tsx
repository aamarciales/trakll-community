import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Link2 } from "lucide-react";
import type {
  FinanceStatementDecision,
  FinancePreparedStatementRow,
} from "@timeflow/shared";
import { Button } from "@finance/components/ui/button";
import { Money } from "@finance/components/common/Money";
import type { StatementImport } from "@finance/types/domain";
import { fmt, useT } from "../../../../lib/i18n";

export function StatementImportPreview({
  statement,
  committing,
  onCommit,
  onCancel,
}: {
  statement: StatementImport;
  committing: boolean;
  onCommit: (decisions: FinanceStatementDecision[]) => void;
  onCancel: () => void;
}) {
  const f = useT().finance;
  const [choices, setChoices] = useState<Record<string, string>>({});
  const choiceFor = (row: FinancePreparedStatementRow) =>
    choices[row.rowId] ??
    (row.matchedTransactionId
      ? `match:${row.matchedTransactionId}`
      : row.matchCandidates?.length
        ? ""
        : "import");
  const activeRows = statement.previewRows.filter(
    (row) => row.duplicateTransactionId == null,
  );
  const unresolved = activeRows.filter((row) => !choiceFor(row)).length;
  const readyCount = activeRows.filter(
    (row) => choiceFor(row) === "import",
  ).length;

  function commit() {
    if (unresolved) return;
    const decisions: FinanceStatementDecision[] = activeRows.map((row) => {
      const choice = choiceFor(row);
      return choice.startsWith("match:")
        ? {
            rowId: row.rowId,
            action: "match",
            transactionId: Number(choice.slice(6)),
          }
        : { rowId: row.rowId, action: choice === "skip" ? "skip" : "import" };
    });
    onCommit(decisions);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface-2 p-3">
          <p className="text-xs text-text-faint">{f.reconciliation.ready}</p>
          <p className="mt-1 font-mono text-xl tabular-nums">{readyCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface-2 p-3">
          <p className="text-xs text-text-faint">
            {f.reconciliation.duplicates}
          </p>
          <p className="mt-1 font-mono text-xl tabular-nums">
            {statement.duplicateCount}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface-2 p-3">
          <p className="text-xs text-text-faint">
            {f.reconciliation.difference}
          </p>
          <Money
            amount={statement.difference}
            currency={statement.currency}
            className="mt-1 font-mono text-xl tabular-nums"
          />
        </div>
      </div>
      <p className="text-sm text-text-muted">{f.reconciliation.matchHint}</p>
      {Math.abs(statement.difference) > 0.01 && (
        <div className="flex gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{f.reconciliation.differenceWarning}</span>
        </div>
      )}
      <div className="max-h-[420px] overflow-auto rounded-lg border border-border">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-surface-2 text-text-faint">
            <tr>
              <th className="px-3 py-2 font-medium">{f.common.date}</th>
              <th className="px-3 py-2 font-medium">{f.common.description}</th>
              <th className="px-3 py-2 font-medium">
                {f.reconciliation.decision}
              </th>
              <th className="px-3 py-2 text-right font-medium">
                {f.common.amount}
              </th>
            </tr>
          </thead>
          <tbody>
            {statement.previewRows.map((row) => (
              <tr key={row.rowId} className="border-t border-border">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                  {row.date}
                </td>
                <td className="max-w-[240px] px-3 py-2">
                  <span className="line-clamp-2">{row.concept}</span>
                </td>
                <td className="min-w-[220px] px-3 py-2">
                  {row.duplicateTransactionId != null ? (
                    <span className="inline-flex items-center gap-1 text-text-faint">
                      <Copy className="h-3.5 w-3.5" />
                      {f.reconciliation.duplicate}
                    </span>
                  ) : (
                    <div className="space-y-1">
                      <select
                        aria-label={`${f.reconciliation.decision}: ${row.concept}`}
                        className="min-h-11 w-full rounded-md border border-border bg-surface px-2 text-xs"
                        value={choiceFor(row)}
                        disabled={committing}
                        onChange={(event) =>
                          setChoices((previous) => ({
                            ...previous,
                            [row.rowId]: event.target.value,
                          }))
                        }
                      >
                        {!!row.matchCandidates?.length && (
                          <option value="">
                            {f.reconciliation.chooseMatch}
                          </option>
                        )}
                        {row.matchCandidates?.map((candidate) => (
                          <option
                            key={candidate.id}
                            value={`match:${candidate.id}`}
                          >
                            {f.reconciliation.matchExisting}: {candidate.date} ·{" "}
                            {candidate.concept}
                            {candidate.accountId == null
                              ? ` · ${f.reconciliation.unassignedAccount}`
                              : ""}
                          </option>
                        ))}
                        <option value="import">
                          {f.reconciliation.importNew}
                        </option>
                        <option value="skip">{f.reconciliation.skipRow}</option>
                      </select>
                      {choiceFor(row).startsWith("match:") ? (
                        <span className="inline-flex items-center gap-1 text-info">
                          <Link2 className="h-3.5 w-3.5" />
                          {f.reconciliation.matched}
                        </span>
                      ) : choiceFor(row) === "import" ? (
                        <span className="inline-flex items-center gap-1 text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {row.transferCandidateId
                            ? f.reconciliation.possibleTransfer
                            : f.reconciliation.ready}
                        </span>
                      ) : null}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums">
                  <Money amount={row.signedAmount} currency={row.currency} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {unresolved > 0 && (
        <p role="status" className="text-sm text-text-muted">
          {fmt(f.reconciliation.matchCount, { count: unresolved })}.{" "}
          {f.reconciliation.reviewRequired}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={committing} onClick={onCancel}>
          {f.common.cancel}
        </Button>
        <Button onClick={commit} disabled={committing || unresolved > 0}>
          {committing ? f.common.saving : f.reconciliation.confirmImport}
        </Button>
      </div>
    </div>
  );
}
