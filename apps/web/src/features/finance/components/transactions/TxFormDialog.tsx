import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { useAuth } from "@clerk/react";
import { toast } from "sonner";
import { CalendarIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import { cn } from "@finance/lib/utils";
import { computeAmountsWithActual } from "@finance/lib/currency";
import { shouldClearActualAmount } from "@finance/lib/account-amount-form";
import {
  createTxFormSchema,
  type TxFormValues,
  VISIBLE_TYPES,
  CURRENCIES,
} from "@finance/lib/validators";
import type {
  Category,
  Debt,
  Transaction,
  FinanceSettings,
  TitheExemption,
} from "@finance/types/domain";
import {
  TITHE_EXEMPTION_AUTO,
  TITHE_EXEMPTION_OPTIONS,
} from "@finance/lib/tithe-exemption";
import { isTitheEnabled } from "@finance/lib/tithe";
import { useSettings } from "@finance/hooks/useSettings";
import { useAccounts } from "@finance/hooks/useAccounts";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Textarea } from "@finance/components/ui/textarea";
import { Label } from "@finance/components/ui/label";
import { Checkbox } from "@finance/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@finance/components/ui/popover";
import { Calendar } from "@finance/components/ui/calendar";
import { useT, fmt } from "../../../../lib/i18n";
import { buildDefaults, type PendingFile } from "./tx-form-defaults";
import {
  TxAttachmentsField,
  TxCategoryField,
  TxDebtFields,
  appendValidFiles,
} from "./TxFormFields";
import { financeKeys } from "@finance/lib/query-keys";

interface TxFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onSubmit: (values: TxFormValues) => Promise<void>;
  editTx?: Transaction;
  prefillTx?: Transaction;
  rates: { trm: number; eurToUsd: number };
}

export function TxFormDialog({
  open,
  onOpenChange,
  categories,
  onSubmit,
  editTx,
  prefillTx,
  rates,
}: TxFormDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const txf = f.transactions.form;
  const v = f.validation;
  const txFormSchema = useMemo(
    () =>
      createTxFormSchema({
        selectType: v.selectType,
        dateRequired: v.dateRequired,
        descriptionRequired: v.descriptionRequired,
        maxChars: v.maxChars,
        selectCategory: v.selectCategory,
        amountRequired: v.amountRequired,
        mustBePositive: v.mustBePositive,
        nameRequired: v.nameRequired,
        invalidHex: v.invalidHex,
        iconRequired: v.iconRequired,
      }),
    [v],
  );
  const typeLabels: Record<(typeof VISIBLE_TYPES)[number], string> = {
    expense: c.debit,
    income: c.credit,
  };
  const { settings } = useSettings();
  const titheEnabled = isTitheEnabled(settings);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const { getToken } = useAuth();

  const api = useApi();

  const { data: debtsData } = useQuery({
    queryKey: financeKeys.debts,
    queryFn: () => api.get<Debt[]>("/debts"),
  });
  const activeDebts =
    debtsData?.filter((d) => d.currentBalance > 0 || d.id === editTx?.debtId) ??
    [];

  const { data: settingsData } = useQuery({
    queryKey: financeKeys.settings,
    queryFn: async () => {
      const rows =
        await api.get<{ key: string; value: unknown }[]>("/settings");
      const map: Record<string, unknown> = {};
      for (const r of rows) map[r.key] = r.value;
      return map as Partial<FinanceSettings>;
    },
  });
  const { accounts: capitalAccounts } = useAccounts();
  const defaultCurrency = (settingsData?.secondaryCurrency ??
    "COP") as TxFormValues["currency"];

  const defaults = useMemo(
    () => buildDefaults(editTx, rates, defaultCurrency, prefillTx),
    [editTx, rates, defaultCurrency, prefillTx],
  );

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TxFormValues>({
    resolver: zodResolver(txFormSchema),
    defaultValues: defaults,
  });

  // Capture defaults when opening; background FX refreshes must not erase edits.
  useEffect(() => {
    if (open) {
      reset(buildDefaults(editTx, rates, defaultCurrency, prefillTx));
      setPendingFiles((prev) => {
        for (const pf of prev) {
          if (pf.preview) URL.revokeObjectURL(pf.preview);
        }
        return [];
      });
    }
  }, [editTx, prefillTx, open, reset]);

  const selectedType = watch("type");
  const selectedCategoryId = watch("categoryId");
  const existingAttachments = watch("attachments") ?? [];
  const selectedAccountId = watch("accountId");
  const selectedCurrency = watch("currency");

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat.id === selectedCategoryId),
    [categories, selectedCategoryId],
  );

  const showDebtFields =
    (selectedCategory?.name === "Deuda" || selectedCategory?.name === "Debt") &&
    selectedType === "expense";
  const isTransfer =
    selectedCategory?.name === "Transferencias" ||
    selectedCategory?.name === "Transfers";

  const filteredCategories = useMemo(() => {
    const isIncome = selectedType === "income";
    return categories.filter(
      (cat) =>
        cat.name === "Transferencias" ||
        cat.name === "Transfers" ||
        (isIncome ? cat.type === "income" : cat.type === "expense"),
    );
  }, [categories, selectedType]);

  const handleFormSubmit = useCallback(
    async (values: TxFormValues) => {
      // Upload pending files first
      const token = await getToken();
      const uploadedUrls: string[] = [];
      for (const pf of pendingFiles) {
        const fd = new FormData();
        fd.append("file", pf.file);
        try {
          const res = await fetch("/api/finance/files/upload", {
            method: "POST",
            body: fd,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
          if (!res.ok) {
            toast.error(f.toasts.uploadError);
            return;
          }
          const data = (await res.json()) as { url?: string };
          if (!data.url) {
            toast.error(f.toasts.uploadError);
            return;
          }
          uploadedUrls.push(data.url);
        } catch {
          toast.error(f.toasts.uploadError);
          return;
        }
      }
      // Merge existing + new attachments
      const existing = values.attachments ?? [];
      const allAttachments = [...existing, ...uploadedUrls];
      try {
        await onSubmit({
          ...values,
          attachments: allAttachments.length > 0 ? allAttachments : undefined,
        });
        setPendingFiles([]);
        onOpenChange(false);
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : f.toasts.intlPaymentError,
        );
      }
    },
    [onSubmit, onOpenChange, pendingFiles, getToken, f.toasts],
  );

  function removeFile(index: number) {
    setPendingFiles((prev) => {
      const copy = [...prev];
      const item = copy[index];
      if (item?.preview) URL.revokeObjectURL(item.preview);
      copy.splice(index, 1);
      return copy;
    });
  }

  const enteredAmount = watch("amount");
  const enteredTrm = watch("trm");
  const actualAmount = watch("actualAmount");
  const selectedAccount = capitalAccounts.find(
    (account) => account.id === selectedAccountId,
  );
  const previewAccount =
    selectedAccount?.currency !== selectedCurrency
      ? selectedAccount
      : undefined;
  const previewCurrency =
    previewAccount?.currency ??
    (selectedCurrency === "USD" ? defaultCurrency : "USD");
  const preview =
    Number.isFinite(enteredAmount) &&
    enteredAmount > 0 &&
    Number.isFinite(enteredTrm) &&
    enteredTrm > 0
      ? computeAmountsWithActual(
          enteredAmount,
          selectedCurrency,
          selectedAccount,
          actualAmount,
          defaultCurrency,
          { ...rates, trm: enteredTrm },
        )
      : null;
  const previewAmount = previewAccount
    ? preview?.accountAmount
    : previewCurrency === "USD"
      ? preview?.amountInBase
      : preview?.amountInSecondary;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-[-0.02em]">
            {editTx ? f.transactions.edit : f.transactions.new}
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="grid gap-4 py-2"
        >
          {/* Account direction is independent from the economic category. */}
          <div className="grid gap-1.5">
            <Label>{txf.direction}</Label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    setValue("categoryId", 0);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VISIBLE_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {typeLabels[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <p className="text-[11px] text-text-muted">{txf.directionHint}</p>
            {errors.type && (
              <p className="text-[12px] text-danger-strong">
                {errors.type.message}
              </p>
            )}
          </div>

          {/* Fecha */}
          <div className="grid gap-1.5">
            <Label>{c.date}</Label>
            <Controller
              name="date"
              control={control}
              render={({ field }) => (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "justify-start text-left font-normal",
                        !field.value && "text-text-muted",
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {field.value
                        ? format(parseISO(field.value), "dd MMM yyyy", {
                            locale: displayLocale,
                          })
                        : f.transactions.selectDate}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={field.value ? parseISO(field.value) : undefined}
                      onSelect={(d) =>
                        d && field.onChange(format(d, "yyyy-MM-dd"))
                      }
                    />
                  </PopoverContent>
                </Popover>
              )}
            />
          </div>

          {/* Concepto */}
          <div className="grid gap-1.5">
            <Label>{c.description}</Label>
            <Input
              {...register("concept")}
              placeholder={txf.conceptPlaceholder}
            />
            {errors.concept && (
              <p className="text-[12px] text-danger-strong">
                {errors.concept.message}
              </p>
            )}
          </div>

          {/* Monto + Moneda */}
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <div className="grid gap-1.5">
              <Label>{c.amount}</Label>
              <Input
                type="number"
                step="any"
                {...register("amount", {
                  valueAsNumber: true,
                  onChange: (event) => {
                    setValue("actualAmount", null);
                    if (showDebtFields)
                      setValue(
                        "capitalAmount",
                        Math.max(
                          0,
                          Number(event.target.value) -
                            (watch("interestAmount") ?? 0),
                        ),
                      );
                  },
                })}
                className="font-mono"
              />
              {errors.amount && (
                <p className="text-[12px] text-danger-strong">
                  {errors.amount.message}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>{c.currency}</Label>
              <Controller
                name="currency"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      const nextCurrency = value as TxFormValues["currency"];
                      if (
                        shouldClearActualAmount(
                          {
                            accountId: selectedAccountId,
                            currency: field.value,
                          },
                          {
                            accountId: selectedAccountId,
                            currency: nextCurrency,
                          },
                        )
                      ) {
                        setValue("actualAmount", null, { shouldDirty: true });
                      }
                      field.onChange(nextCurrency);
                    }}
                  >
                    <SelectTrigger className="w-[90px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((cur) => (
                        <SelectItem key={cur} value={cur}>
                          {cur}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.currency && (
                <p className="text-[12px] text-danger-strong">
                  {errors.currency.message}
                </p>
              )}
            </div>
          </div>

          <TxCategoryField
            control={control}
            error={errors.categoryId}
            filteredCategories={filteredCategories}
            selectedType={selectedType}
            onCreated={(id) => setValue("categoryId", id)}
          />

          {selectedType === "income" && titheEnabled && (
            <div className="grid gap-1.5">
              <Label>{txf.tithe}</Label>
              <Controller
                name="titheExemption"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ?? TITHE_EXEMPTION_AUTO}
                    onValueChange={(v) =>
                      field.onChange(
                        v === TITHE_EXEMPTION_AUTO
                          ? null
                          : (v as TitheExemption),
                      )
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TITHE_EXEMPTION_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-[11px] text-text-muted">
                {f.transactions.titheExemptionHint}
              </p>
            </div>
          )}

          {/* Account */}
          {capitalAccounts.length > 0 && (
            <div className="grid gap-1.5">
              <Label>{c.account}</Label>
              <Controller
                name="accountId"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ?? "__none__"}
                    onValueChange={(value) => {
                      const nextAccountId = value === "__none__" ? null : value;
                      if (
                        shouldClearActualAmount(
                          {
                            accountId: field.value,
                            currency: selectedCurrency,
                          },
                          {
                            accountId: nextAccountId,
                            currency: selectedCurrency,
                          },
                        )
                      ) {
                        setValue("actualAmount", null, { shouldDirty: true });
                      }
                      field.onChange(nextAccountId);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={c.none} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{c.none}</SelectItem>
                      {capitalAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.name} ({acc.currency})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          )}

          {(() => {
            const selAcc = capitalAccounts.find(
              (a) => a.id === selectedAccountId,
            );
            return selAcc && selectedCurrency !== selAcc.currency;
          })() && (
            <div className="grid gap-1.5">
              <Label>
                {fmt(
                  selectedType === "income"
                    ? txf.actualAmountCredited
                    : txf.actualAmountDebited,
                  {
                    currency: capitalAccounts.find(
                      (a) => a.id === selectedAccountId,
                    )!.currency,
                  },
                )}
              </Label>
              <Controller
                name="actualAmount"
                control={control}
                render={({ field }) => (
                  <Input
                    type="number"
                    step="0.01"
                    placeholder={fmt(txf.fxOptionalOfficial, {
                      rate: enteredTrm.toLocaleString(),
                    })}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                )}
              />
              <p className="text-[11px] text-text-muted">{txf.fxHint}</p>
            </div>
          )}

          {/* Debt fields — only when category = "Deuda" */}
          {showDebtFields && (
            <TxDebtFields
              control={control}
              register={register}
              activeDebts={activeDebts}
              onInterestChange={(interest) =>
                setValue("capitalAmount", Math.max(0, enteredAmount - interest))
              }
            />
          )}

          {/* Transfer info */}
          {isTransfer && (
            <p className="text-[12px] text-text-muted rounded-md bg-surface-2 px-3 py-2">
              {txf.transferNote}
            </p>
          )}

          {/* TRM */}
          <div className="grid gap-1.5">
            <Label>{txf.fxRateForDay}</Label>
            <Input
              type="number"
              step="0.01"
              {...register("trm", {
                valueAsNumber: true,
                onChange: () => setValue("actualAmount", null),
              })}
              className="font-mono"
            />
            <p className="text-[11px] text-text-faint">{txf.fxRatePrefilled}</p>
            {previewAmount != null && (
              <p className="font-mono text-[12px] text-text-muted">
                {fmt(txf.conversionPreview, {
                  amount: previewAmount.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  }),
                  currency: previewCurrency,
                })}
              </p>
            )}
          </div>

          {/* Recurring */}
          <Controller
            name="isRecurring"
            control={control}
            render={({ field }) => (
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={field.value ?? false}
                  onCheckedChange={field.onChange}
                />
                <span className="text-[13px]">{txf.recurring}</span>
              </label>
            )}
          />

          {/* Notas */}
          <div className="grid gap-1.5">
            <Label>
              {txf.notes} {c.optional}
            </Label>
            <Textarea {...register("notes")} rows={2} />
          </div>

          <TxAttachmentsField
            existingAttachments={existingAttachments}
            pendingFiles={pendingFiles}
            onAddFiles={(files) =>
              setPendingFiles((prev) => appendValidFiles(prev, files))
            }
            onRemoveFile={removeFile}
          />

          {Object.keys(errors).length > 0 && (
            <div className="text-[12px] text-danger-strong">
              <p>{txf.formErrors}</p>
              <ul className="list-disc pl-4">
                {Object.entries(errors).map(([field, error]) => (
                  <li key={field}>{error?.message || txf.formErrors}</li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {c.cancel}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? c.saving : c.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
