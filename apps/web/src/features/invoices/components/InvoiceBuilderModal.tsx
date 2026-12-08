import { useEffect, useMemo, useRef, useState } from "react";
import {
  createInvoiceTaxSnapshot,
  invoiceTotalCents,
  type BillableProjectGroup,
} from "@timeflow/shared";
import { TfModal } from "../../../components/tf/TfModal";
import { TfSelect } from "../../../components/tf/TfSelect";
import { formatDuration } from "../../../lib/money";
import { formatMoneyExact } from "../../../lib/format-display";
import { getNumberLocale } from "../../../lib/locale";
import { t } from "../../../lib/i18n";
import { useClients } from "../../clients/hooks/useClients";
import { useAppSettings } from "../../settings/hooks/useSettings";
import {
  useBillableGroupsMany,
  useBillableMonths,
  useCreateInvoice,
} from "../hooks/useInvoices";
import {
  mergeBillableMonthGroups,
  monthKey,
  parseMonthKey,
} from "../lib/billable-groups";
import {
  browserTimeZone,
  formatZonedDay,
  formatZonedTime,
  zonedYearMonth,
} from "../../../lib/zoned-calendar";

function groupKey(group: BillableProjectGroup): string {
  return group.projectId ?? "__none__";
}

function formatMonthLabel(year: number, month: number): string {
  return new Intl.DateTimeFormat(getNumberLocale(), {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

type InvoiceBuilderModalProps = {
  open: boolean;
  onClose: () => void;
};

export function InvoiceBuilderModal({
  open,
  onClose,
}: InvoiceBuilderModalProps) {
  const { data: clients = [] } = useClients();
  const create = useCreateInvoice();
  const settings = useAppSettings();

  const [clientId, setClientId] = useState("");
  const [selectedMonthKeys, setSelectedMonthKeys] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const { data: months = [], isLoading: monthsLoading } = useBillableMonths(
    clientId || null,
  );

  const parsedMonths = useMemo(
    () =>
      selectedMonthKeys
        .map(parseMonthKey)
        .filter((m): m is { year: number; month: number } => m != null),
    [selectedMonthKeys],
  );

  const groupQueries = useBillableGroupsMany(clientId || null, parsedMonths);
  const groupsLoading = groupQueries.some((q) => q.isLoading);
  const monthGroups = mergeBillableMonthGroups(
    groupQueries.flatMap((q) => (q.data ? [q.data] : [])),
  );
  const groups = monthGroups.groups;
  const alreadyInvoiced = monthGroups.alreadyInvoiced;

  const client = clients.find((c) => c.id === clientId);
  const currency = client?.currency ?? "USD";
  const clientLabel = client?.name ?? t.invoices.selectClient;

  useEffect(() => {
    if (!clientId || months.length === 0) {
      setSelectedMonthKeys((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    setSelectedMonthKeys((prev) => {
      const valid = prev.filter((key) =>
        months.some((m) => monthKey(m.year, m.month) === key),
      );
      if (valid.length > 0) {
        return valid.length === prev.length &&
          valid.every((key, i) => key === prev[i])
          ? prev
          : valid;
      }
      const next = [monthKey(months[0]!.year, months[0]!.month)];
      return prev.length === 1 && prev[0] === next[0] ? prev : next;
    });
  }, [clientId, months]);

  const timeZone = browserTimeZone();
  const locale = getNumberLocale();
  const seenEntryIds = useRef(new Set<string>());

  useEffect(() => {
    seenEntryIds.current = new Set();
    setSelectedIds(new Set());
  }, [clientId]);

  const allEntryIdsKey = groups
    .flatMap((g) => g.entries.map((e) => e.timeEntryId))
    .join(",");
  const allEntryIds = useMemo(
    () => (allEntryIdsKey.length === 0 ? [] : allEntryIdsKey.split(",")),
    [allEntryIdsKey],
  );

  useEffect(() => {
    setSelectedIds((prev) => {
      const available = new Set(allEntryIds);
      const next = new Set<string>();
      for (const id of prev) {
        if (available.has(id)) next.add(id);
      }
      for (const id of allEntryIds) {
        if (!seenEntryIds.current.has(id)) next.add(id);
      }
      seenEntryIds.current = available;
      if (next.size === prev.size && [...next].every((id) => prev.has(id))) {
        return prev;
      }
      return next;
    });
  }, [allEntryIds]);

  const selectedTotal = useMemo(() => {
    return groups
      .flatMap((g) => g.entries)
      .filter((e) => selectedIds.has(e.timeEntryId))
      .reduce((acc, e) => acc + e.amountCents, 0);
  }, [groups, selectedIds]);

  const selectedCentsByMonth = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of groups) {
      for (const e of g.entries) {
        if (!selectedIds.has(e.timeEntryId)) continue;
        const { year, month } = zonedYearMonth(e.startedAt, timeZone);
        const key = monthKey(year, month);
        map.set(key, (map.get(key) ?? 0) + e.amountCents);
      }
    }
    return map;
  }, [groups, selectedIds, timeZone]);

  const selectedTotalWithTaxes = invoiceTotalCents(
    selectedTotal,
    createInvoiceTaxSnapshot(selectedTotal, settings),
  );

  function toggleMonth(key: string) {
    setSelectedMonthKeys((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev;
        return prev.filter((k) => k !== key);
      }
      const next = [...prev, key];
      return months
        .map((m) => monthKey(m.year, m.month))
        .filter((k) => next.includes(k));
    });
  }

  function toggleProject(group: BillableProjectGroup) {
    const ids = group.entries.map((e) => e.timeEntryId);
    const allOn = ids.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (allOn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function toggleEntry(timeEntryId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(timeEntryId)) next.delete(timeEntryId);
      else next.add(timeEntryId);
      return next;
    });
  }

  async function handleCreate() {
    if (!clientId || selectedIds.size === 0) return;

    const lineItems = groups.flatMap((g) =>
      g.entries
        .filter((entry) => selectedIds.has(entry.timeEntryId))
        .map((entry) => ({
          description: g.projectName,
          quantitySeconds: entry.quantitySeconds,
          unitRateCents: entry.unitRateCents,
          sourceTimeEntryIds: [entry.timeEntryId],
        })),
    );

    await create.mutateAsync({
      clientId,
      issueDate: Date.now(),
      lineItems,
    });
    setSelectedIds(new Set());
    onClose();
  }

  function handleClose() {
    setSelectedIds(new Set());
    onClose();
  }

  return (
    <TfModal
      open={open}
      title={t.invoices.builder}
      onClose={handleClose}
      width={600}
      footer={
        <>
          <div className="grow" />
          {selectedIds.size > 0 ? (
            <span className="fig text-sm font-bold">
              {t.invoices.total}:{" "}
              {formatMoneyExact(selectedTotalWithTaxes, currency)}
            </span>
          ) : null}
          <button
            type="button"
            className="btn btn-light hover"
            onClick={handleClose}
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            className="btn btn-dark hover lift"
            disabled={!clientId || selectedIds.size === 0 || create.isPending}
            onClick={() => void handleCreate()}
          >
            {t.invoices.createDraft}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="field">
          <label>{t.invoices.selectClient}</label>
          <TfSelect
            value={clientId}
            displayValue={clientLabel}
            onChange={(e) => {
              setClientId(e.target.value);
              setSelectedMonthKeys([]);
              setSelectedIds(new Set());
            }}
          >
            <option value="">{t.invoices.selectClient}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </TfSelect>
        </div>

        {clientId ? (
          <>
            <div className="field">
              <label>{t.invoices.selectMonth}</label>
              {monthsLoading ? (
                <p className="text-sm text-[var(--ink-3)]">
                  {t.common.loading}
                </p>
              ) : months.length === 0 ? (
                <p className="text-sm text-[var(--ink-3)]">
                  {t.invoices.noUnbilledMonths}
                </p>
              ) : (
                <div className="space-y-1 rounded-[14px] bg-[var(--inset)] px-2 py-1.5">
                  {months.map((m) => {
                    const key = monthKey(m.year, m.month);
                    const checked = selectedMonthKeys.includes(key);
                    const amountCents = checked
                      ? (selectedCentsByMonth.get(key) ?? 0)
                      : m.totalCents;
                    return (
                      <label
                        key={key}
                        className="hover flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-1.5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMonth(key)}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {formatMonthLabel(m.year, m.month)}
                        </span>
                        <span className="fig text-sm font-semibold">
                          {formatMoneyExact(amountCents, currency)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {parsedMonths.length > 0 ? (
              <div className="field">
                <label>{t.invoices.selectProjects}</label>
                <div className="scroll max-h-[360px] space-y-2">
                  {groupsLoading ? (
                    <p className="text-sm text-[var(--ink-3)]">
                      {t.common.loading}
                    </p>
                  ) : groups.length === 0 &&
                    alreadyInvoiced.entryCount === 0 ? (
                    <p className="text-sm text-[var(--ink-3)]">
                      {t.invoices.unbilledEmptyMonth}
                    </p>
                  ) : groups.length === 0 ? (
                    <p className="px-1 text-xs text-[var(--ink-2)]">
                      {t.invoices.alreadyInvoiced
                        .replace("{count}", String(alreadyInvoiced.entryCount))
                        .replace(
                          "{amount}",
                          formatMoneyExact(
                            alreadyInvoiced.totalCents,
                            currency,
                          ),
                        )}
                    </p>
                  ) : (
                    <>
                      {groups.map((group) => {
                        const ids = group.entries.map((e) => e.timeEntryId);
                        const selectedCount = ids.filter((id) =>
                          selectedIds.has(id),
                        ).length;
                        const allOn = selectedCount === ids.length;
                        const someOn = selectedCount > 0 && !allOn;
                        const selectedSeconds = group.entries
                          .filter((e) => selectedIds.has(e.timeEntryId))
                          .reduce((s, e) => s + e.quantitySeconds, 0);
                        const selectedCents = group.entries
                          .filter((e) => selectedIds.has(e.timeEntryId))
                          .reduce((s, e) => s + e.amountCents, 0);
                        return (
                          <div
                            key={groupKey(group)}
                            className="rounded-[14px] bg-[var(--inset)] px-3 py-2"
                          >
                            <label className="hover flex cursor-pointer items-center gap-3">
                              <input
                                type="checkbox"
                                checked={allOn}
                                ref={(el) => {
                                  if (el) el.indeterminate = someOn;
                                }}
                                onChange={() => toggleProject(group)}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold">
                                  {group.projectName}
                                </p>
                                <p className="text-xs text-[var(--ink-2)]">
                                  {t.invoices.sessionsCount.replace(
                                    "{count}",
                                    String(selectedCount),
                                  )}
                                </p>
                              </div>
                              <span className="fig text-sm">
                                {formatDuration(selectedSeconds)}
                              </span>
                              <span className="fig text-sm font-bold">
                                {formatMoneyExact(selectedCents, currency)}
                              </span>
                            </label>
                            <div className="mt-1 space-y-0.5 pl-7">
                              {group.entries.map((entry) => (
                                <label
                                  key={entry.timeEntryId}
                                  className="hover flex cursor-pointer items-center gap-2 rounded-[10px] px-1 py-1.5"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedIds.has(entry.timeEntryId)}
                                    onChange={() =>
                                      toggleEntry(entry.timeEntryId)
                                    }
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-medium">
                                      {formatZonedDay(
                                        entry.startedAt,
                                        timeZone,
                                        locale,
                                      )}{" "}
                                      ·{" "}
                                      {formatZonedTime(
                                        entry.startedAt,
                                        timeZone,
                                      )}
                                      –
                                      {formatZonedTime(entry.endedAt, timeZone)}
                                    </p>
                                  </div>
                                  <span className="fig text-xs text-[var(--ink-2)]">
                                    {formatDuration(entry.quantitySeconds)}
                                  </span>
                                  <span className="fig text-xs font-semibold">
                                    {formatMoneyExact(
                                      entry.amountCents,
                                      currency,
                                    )}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {alreadyInvoiced.entryCount > 0 ? (
                        <p className="px-1 pt-1 text-xs text-[var(--ink-2)]">
                          {t.invoices.alreadyInvoiced
                            .replace(
                              "{count}",
                              String(alreadyInvoiced.entryCount),
                            )
                            .replace(
                              "{amount}",
                              formatMoneyExact(
                                alreadyInvoiced.totalCents,
                                currency,
                              ),
                            )}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </TfModal>
  );
}
