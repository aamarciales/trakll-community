import { useEffect, useState, useRef, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, X, Upload, FileText } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@clerk/react";
import { useAuthenticatedFileUrl } from "@finance/hooks/useAuthenticatedFile";
import { useAccounts } from "@finance/hooks/useAccounts";
import { cn } from "@finance/lib/utils";
import { shouldClearActualAmount } from "@finance/lib/account-amount-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import { CURRENCIES, VISIBLE_TYPES } from "@finance/lib/validators";
import type { Category, Currency } from "@finance/types/domain";
import { fmt, useT } from "../../../../lib/i18n";
import type { EnrichedInvoice } from "@finance/hooks/useInvoices";
import { isInflowTransaction } from "@finance/lib/tx-polarity";
import { resolveInvoiceTotals } from "@finance/lib/invoice-totals";
import { useTRM } from "@finance/hooks/useTRM";

interface InvoiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onSubmit: (data: {
    merchant: string;
    branch?: string;
    date: string;
    currency: Currency;
    items: Array<{
      name: string;
      quantity: number;
      unitPrice: number;
      subCategory?: string;
    }>;
    categoryId: number;
    transactionType?: "expense" | "income";
    attachmentUrl?: string;
    accountId?: string | null;
    actualAmount?: number | null;
  }) => Promise<void>;
  editInvoice?: EnrichedInvoice;
}

export function InvoiceFormDialog({
  open,
  onOpenChange,
  categories,
  onSubmit,
  editInvoice,
}: InvoiceFormDialogProps) {
  const f = useT().finance;
  const inv = f.invoices;
  const c = f.common;
  const txf = f.transactions.form;
  const v = f.validation;
  const invoiceSchema = useMemo(
    () =>
      z.object({
        merchant: z.string().min(1, v.merchantRequired),
        branch: z.string().optional(),
        date: z.string().min(1),
        currency: z.enum(CURRENCIES),
        categoryId: z.number().positive(),
        transactionType: z.enum(["expense", "income"]),
        items: z
          .array(
            z.object({
              name: z.string().min(1, v.nameRequired),
              quantity: z.number({ message: v.quantityRequired }).positive(),
              unitPrice: z.number({ message: v.priceRequired }).positive(),
              subCategory: z.string().optional(),
            }),
          )
          .min(1, v.addAtLeastOneItem),
        accountId: z.string().nullable().optional(),
        actualAmount: z
          .number()
          .positive(v.mustBePositive)
          .nullable()
          .optional(),
      }),
    [v],
  );
  type InvoiceFormValues = z.infer<typeof invoiceSchema>;
  const typeLabels: Record<(typeof VISIBLE_TYPES)[number], string> = {
    expense: c.debit,
    income: c.credit,
  };
  const { getToken } = useAuth();
  const isEditing = !!editInvoice;
  const editCategoryId = editInvoice?.transactionCategoryId ?? 1;
  const { trm } = useTRM();
  const { accounts: capitalAccounts } = useAccounts();

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<string | null>(
    null,
  );
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    url: existingAttachmentPreviewUrl,
    loading: attachmentPreviewLoading,
  } = useAuthenticatedFileUrl(pendingFile ? null : existingAttachment);

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      merchant: "",
      branch: "",
      date: new Date().toISOString().slice(0, 10),
      currency: "COP",
      categoryId: 0,
      transactionType: "expense",
      items: [{ name: "", quantity: 1, unitPrice: 0 }],
      accountId: null,
      actualAmount: null,
    },
  });

  useEffect(() => {
    if (isEditing && editInvoice) {
      reset({
        merchant: editInvoice.merchant,
        branch: editInvoice.branch ?? "",
        date: editInvoice.date,
        currency: editInvoice.currency,
        categoryId: editCategoryId,
        transactionType: isInflowTransaction({
          type: editInvoice.transactionType ?? "expense",
          concept: editInvoice.transactionConcept ?? "",
          flowDirection: editInvoice.transactionFlowDirection,
        })
          ? "income"
          : "expense",
        items:
          editInvoice.items.length > 0
            ? editInvoice.items.map((item) => ({
                name: item.name,
                quantity: item.quantity,
                unitPrice:
                  item.unitPrice ??
                  item.totalPrice / Math.max(item.quantity, 1),
                subCategory: item.subCategory ?? undefined,
              }))
            : [{ name: "", quantity: 1, unitPrice: 0 }],
        accountId: editInvoice.transactionAccountId ?? null,
        actualAmount: editInvoice.transactionAccountAmount ?? null,
      });
      setExistingAttachment(editInvoice.attachmentUrl ?? null);
      setPendingFile(null);
    } else {
      reset({
        merchant: "",
        branch: "",
        date: new Date().toISOString().slice(0, 10),
        currency: "COP",
        categoryId: 0,
        transactionType: "expense",
        items: [{ name: "", quantity: 1, unitPrice: 0 }],
        accountId: null,
        actualAmount: null,
      });
      setExistingAttachment(null);
      setPendingFile(null);
    }
  }, [editInvoice, open, reset]);

  const items = watch("items");
  const currency = watch("currency");
  const accountId = watch("accountId");
  const transactionType = watch("transactionType");
  const filteredCategories = categories.filter(
    (category) =>
      category.type === transactionType ||
      category.name === "Transferencias" ||
      category.name === "Transfers",
  );
  const { total } = resolveInvoiceTotals({ items }, editInvoice);

  async function uploadFile(file: File): Promise<string> {
    setUploadProgress(10);
    const formData = new FormData();
    formData.append("file", file);
    const token = await getToken();
    setUploadProgress(30);

    return new Promise<string>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/finance/files/upload");
      if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.round((e.loaded / e.total) * 70) + 30; // 30-100%
          setUploadProgress(pct);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data.url) {
              setUploadProgress(100);
              resolve(data.url);
            } else {
              reject(new Error(v.serverNoFileUrl));
            }
          } catch {
            reject(new Error(v.processResponseError));
          }
        } else {
          let errMsg = `Error ${xhr.status}`;
          try {
            const errData = JSON.parse(xhr.responseText);
            errMsg = errData.error || errMsg;
          } catch {
            /* non-JSON error body */
          }
          reject(new Error(errMsg));
        }
      };
      xhr.onerror = () => reject(new Error(v.connectionErrorUpload));
      xhr.send(formData);
    });
  }

  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleFormSubmit(values: InvoiceFormValues) {
    setSubmitError(null);
    setUploadProgress(0);
    try {
      let attachmentUrl = existingAttachment ?? undefined;

      if (pendingFile) {
        try {
          attachmentUrl = await uploadFile(pendingFile);
        } catch (uploadErr) {
          setUploadProgress(0);
          setSubmitError(
            uploadErr instanceof Error ? uploadErr.message : v.uploadFailed,
          );
          toast.error(f.toasts.uploadError);
          return;
        }
      }

      await onSubmit({
        ...values,
        attachmentUrl,
      });
      reset();
      setPendingFile(null);
      setExistingAttachment(null);
      setUploadProgress(0);
      onOpenChange(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : v.saveInvoiceFailed;
      setSubmitError(msg);
      setUploadProgress(0);
      toast.error(msg);
    }
  }

  const hasFile = !!pendingFile || !!existingAttachment;
  const fileName =
    pendingFile?.name ??
    (existingAttachment ? existingAttachment.split("/").pop() : null);
  const isImage =
    pendingFile?.type.startsWith("image/") ??
    (existingAttachment
      ? /\.(jpg|jpeg|png|webp|heic)$/i.test(existingAttachment)
      : false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">
            {isEditing ? inv.edit : inv.new}
          </DialogTitle>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="grid gap-4 py-2"
        >
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div className="grid gap-1.5">
              <Label>{c.merchant}</Label>
              <Input
                {...register("merchant")}
                placeholder={inv.merchantPlaceholder}
              />
              {errors.merchant && (
                <p className="text-[12px] text-danger-strong">
                  {errors.merchant.message}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>{c.date}</Label>
              <Input type="date" {...register("date")} />
            </div>
          </div>

          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div className="grid gap-1.5">
              <Label>{c.branch}</Label>
              <Input
                {...register("branch")}
                placeholder={inv.branchPlaceholder}
              />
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
                      const nextCurrency = value as Currency;
                      if (
                        shouldClearActualAmount(
                          { accountId, currency: field.value },
                          { accountId, currency: nextCurrency },
                        )
                      ) {
                        setValue("actualAmount", null, { shouldDirty: true });
                      }
                      field.onChange(nextCurrency);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-[140px_1fr] gap-3">
            <div className="grid gap-1.5">
              <Label>{txf.direction}</Label>
              <Controller
                name="transactionType"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      field.onChange(v);
                      const first = categories.find((c) => c.type === v);
                      if (first?.id) setValue("categoryId", first.id);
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
            </div>
            <div className="grid gap-1.5">
              <Label>{c.category}</Label>
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value ? String(field.value) : ""}
                    onValueChange={(v) => field.onChange(Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={c.select} />
                    </SelectTrigger>
                    <SelectContent>
                      {filteredCategories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.categoryId && (
                <p className="text-[12px] text-danger-strong">
                  {errors.categoryId.message}
                </p>
              )}
            </div>
          </div>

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
                          { accountId: field.value, currency },
                          { accountId: nextAccountId, currency },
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
            const selAcc = capitalAccounts.find((a) => a.id === accountId);
            return selAcc && currency !== selAcc.currency;
          })() && (
            <div className="grid gap-1.5">
              <Label>
                {fmt(txf.actualAmountDebited, {
                  currency: capitalAccounts.find((a) => a.id === accountId)!
                    .currency,
                })}
              </Label>
              <Controller
                name="actualAmount"
                control={control}
                render={({ field }) => (
                  <Input
                    type="number"
                    step="0.01"
                    placeholder={fmt(txf.fxOptionalOfficial, {
                      rate: trm.toLocaleString("en-US"),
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

          <div className="grid grid-cols-[1fr_240px] gap-6">
            {/* Left: items */}
            <div className="grid gap-2">
              <Label className="text-[12px] uppercase tracking-[0.06em] text-text-muted">
                {c.items}
              </Label>
              {items.map((_, i) => {
                const itemErrs = errors.items?.[i] as
                  | Record<string, { message?: string }>
                  | undefined;
                return (
                  <div key={i} className="grid gap-1">
                    <div className="grid grid-cols-[1fr_50px_80px_28px] gap-2 items-center">
                      <div>
                        {i === 0 && (
                          <span className="text-[11px] text-text-faint">
                            {c.description}
                          </span>
                        )}
                        <Input
                          {...register(`items.${i}.name`)}
                          placeholder={inv.itemPlaceholder}
                          className={cn(
                            "text-[13px]",
                            itemErrs?.name && "border-danger-strong",
                          )}
                        />
                      </div>
                      <div>
                        {i === 0 && (
                          <span className="text-[11px] text-text-faint">
                            Qty
                          </span>
                        )}
                        <Input
                          type="number"
                          step="any"
                          {...register(`items.${i}.quantity`, {
                            valueAsNumber: true,
                          })}
                          className={cn(
                            "text-[13px] font-mono",
                            itemErrs?.quantity && "border-danger-strong",
                          )}
                        />
                      </div>
                      <div>
                        {i === 0 && (
                          <span className="text-[11px] text-text-faint">
                            {c.price}
                          </span>
                        )}
                        <Input
                          type="number"
                          step="any"
                          {...register(`items.${i}.unitPrice`, {
                            valueAsNumber: true,
                          })}
                          className={cn(
                            "text-[13px] font-mono",
                            itemErrs?.unitPrice && "border-danger-strong",
                          )}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-7 shrink-0"
                        disabled={items.length <= 1}
                        onClick={() => {
                          const n = [...items];
                          n.splice(i, 1);
                          reset({ ...watch(), items: n });
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    {itemErrs && (
                      <p className="text-[11px] text-danger-strong">
                        {[
                          itemErrs.name?.message,
                          itemErrs.quantity?.message,
                          itemErrs.unitPrice?.message,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit gap-1 text-[12px]"
                onClick={() => {
                  reset({
                    ...watch(),
                    items: [...items, { name: "", quantity: 1, unitPrice: 0 }],
                  });
                }}
              >
                <Plus className="h-3 w-3" /> Add item
              </Button>
              {typeof errors.items?.message === "string" && (
                <p className="text-[12px] text-danger-strong">
                  {errors.items.message}
                </p>
              )}

              <div className="flex items-center justify-between rounded-md bg-surface-2 px-3 py-2 text-[13px]">
                <span className="text-text-muted">{c.total}</span>
                <span className="font-mono font-medium">
                  {currency}{" "}
                  {total.toLocaleString("en-US", {
                    minimumFractionDigits: currency !== "COP" ? 2 : 0,
                  })}
                </span>
              </div>
            </div>

            {/* Right: soporte */}
            <div className="flex flex-col gap-4 self-start sticky top-0">
              <Label className="text-[12px] uppercase tracking-[0.06em] text-text-muted">
                {inv.support}
              </Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setPendingFile(f);
                }}
              />
              <div className="w-[240px]">
                {hasFile ? (
                  <div className="rounded-lg border border-border overflow-hidden">
                    {isImage ? (
                      attachmentPreviewLoading && !pendingFile ? (
                        <div className="flex h-[180px] items-center justify-center text-text-muted text-[12px]">
                          Loading…
                        </div>
                      ) : (
                        <img
                          src={
                            pendingFile
                              ? URL.createObjectURL(pendingFile)
                              : (existingAttachmentPreviewUrl ?? "")
                          }
                          alt="Soporte"
                          className="w-full h-[180px] object-cover"
                        />
                      )
                    ) : (
                      <div className="flex items-center gap-2 p-3 h-[180px]">
                        <FileText className="h-8 w-8 text-text-muted" />
                        <span className="flex-1 truncate text-[12px] text-text-muted">
                          {fileName}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between px-3 py-1.5 bg-surface-2">
                      <span className="truncate text-[11px] text-text-muted max-w-[140px]">
                        {fileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingFile(null);
                          setExistingAttachment(null);
                          if (fileInputRef.current)
                            fileInputRef.current.value = "";
                        }}
                        className="text-[11px] text-danger-strong hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border w-full h-[180px] text-[13px] text-text-muted transition-colors hover:border-brand/40 hover:bg-brand/5 hover:text-brand"
                  >
                    <Upload className="h-5 w-5" />
                    Upload image or PDF
                  </button>
                )}
                {uploadProgress > 0 && uploadProgress < 100 && (
                  <div className="mt-2 h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}
                {uploadProgress > 0 && (
                  <p className="mt-1 text-[11px] text-text-muted text-center">
                    {uploadProgress >= 100
                      ? "Processing…"
                      : `Uploading… ${uploadProgress}%`}
                  </p>
                )}
              </div>
            </div>
          </div>

          {Object.keys(errors).length > 0 && (
            <div className="rounded-md bg-red-50 px-3 py-2">
              <p className="text-[12px] font-medium text-danger-strong mb-1">
                Corrige estos errores:
              </p>
              <ul className="text-[11px] text-danger-strong list-disc pl-4 space-y-0.5">
                {errors.merchant && (
                  <li>Merchant: {errors.merchant.message}</li>
                )}
                {errors.date && <li>Date: {errors.date.message}</li>}
                {errors.currency && (
                  <li>Currency: {errors.currency.message}</li>
                )}
                {errors.categoryId && (
                  <li>Category: {errors.categoryId.message}</li>
                )}
                {Array.isArray(errors.items) &&
                  errors.items.map((itemErr, i) =>
                    itemErr ? (
                      <li key={i}>
                        Item {i + 1}:{" "}
                        {[
                          itemErr.name?.message,
                          itemErr.quantity?.message,
                          itemErr.unitPrice?.message,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </li>
                    ) : null,
                  )}
                {typeof errors.items?.message === "string" && (
                  <li>{errors.items.message}</li>
                )}
              </ul>
            </div>
          )}
          {submitError && (
            <p className="text-[12px] text-danger-strong rounded-md bg-red-50 px-3 py-2">
              {submitError}
            </p>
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
