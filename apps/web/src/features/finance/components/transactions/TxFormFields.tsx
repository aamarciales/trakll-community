import { useCallback, useRef, useState } from "react";
import {
  Controller,
  type Control,
  type FieldError,
  type UseFormRegister,
} from "react-hook-form";
import { Link2, Plus, Upload, X, FileText } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import type { TxFormValues } from "@finance/lib/validators";
import type { Category, Debt } from "@finance/types/domain";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import { displayCategoryName } from "@finance/lib/category-display";
import { useT, fmt } from "../../../../lib/i18n";
import { useOpenAuthenticatedFile } from "@finance/hooks/useAuthenticatedFile";
import {
  ACCEPTED_TYPES,
  MAX_FILES,
  MAX_FILE_SIZE,
  type PendingFile,
} from "./tx-form-defaults";
import { financeKeys } from "@finance/lib/query-keys";

/** Category select with inline "new category" creation. */
export function TxCategoryField({
  control,
  error,
  filteredCategories,
  selectedType,
  onCreated,
}: {
  control: Control<TxFormValues>;
  error: FieldError | undefined;
  filteredCategories: Category[];
  selectedType: TxFormValues["type"];
  onCreated: (id: number) => void;
}) {
  const f = useT().finance;
  const c = f.common;
  const txf = f.transactions.form;
  const api = useApi();
  const queryClient = useQueryClient();
  const [newCatName, setNewCatName] = useState<string | undefined>(undefined);

  const handleCreateCategory = useCallback(async () => {
    if (!newCatName?.trim()) return;
    const isIncome = selectedType === "income";
    const colors = [
      "#10B981",
      "#3B82F6",
      "#8B5CF6",
      "#F59E0B",
      "#EF4444",
      "#EC4899",
      "#06B6D4",
      "#84CC16",
    ];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const result = await api.post<{ id: number }>("/categories", {
      name: newCatName.trim(),
      color,
      icon: "more-horizontal",
      type: isIncome ? "income" : "expense",
      isSystem: false,
    });
    await queryClient.invalidateQueries({ queryKey: financeKeys.categories });
    onCreated(result.id);
    setNewCatName(undefined);
  }, [api, newCatName, queryClient, onCreated, selectedType]);

  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <Label>{c.category}</Label>
        <button
          type="button"
          onClick={() => setNewCatName("")}
          className="inline-flex items-center gap-1 text-[11px] text-text-muted hover:text-brand"
        >
          <Plus className="h-3 w-3" /> {c.new}
        </button>
      </div>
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
              {filteredCategories.map((cat) => (
                <SelectItem key={cat.id} value={String(cat.id)}>
                  <span className="flex items-center gap-2">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {displayCategoryName(cat.name, cat.isSystem)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {newCatName !== undefined && (
        <div className="flex gap-2">
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder={txf.categoryName}
            className="flex-1 rounded-md border border-border px-2 py-1 text-[13px]"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleCreateCategory();
              }
            }}
          />
          <button
            type="button"
            onClick={handleCreateCategory}
            disabled={!newCatName.trim()}
            className="rounded-md bg-brand px-3 py-1 text-[12px] font-medium text-white disabled:opacity-50"
          >
            {c.new}
          </button>
          <button
            type="button"
            onClick={() => setNewCatName(undefined)}
            className="rounded-md border border-border px-2 py-1 text-[12px] text-text-muted"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
      {error && (
        <p className="text-[12px] text-danger-strong">{error.message}</p>
      )}
    </div>
  );
}

/** Debt link + principal/interest split — shown when category = "Deuda". */
export function TxDebtFields({
  control,
  register,
  activeDebts,
  onInterestChange,
}: {
  control: Control<TxFormValues>;
  register: UseFormRegister<TxFormValues>;
  activeDebts: Debt[];
  onInterestChange: (interest: number) => void;
}) {
  const f = useT().finance;
  const txf = f.transactions.form;

  return (
    <>
      <div className="grid gap-1.5">
        <Label>{txf.linkedDebt}</Label>
        {activeDebts.length > 0 ? (
          <Controller
            name="debtId"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value ? String(field.value) : ""}
                onValueChange={(v) => field.onChange(Number(v))}
              >
                <SelectTrigger>
                  <SelectValue placeholder={txf.selectDebt} />
                </SelectTrigger>
                <SelectContent>
                  {activeDebts.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      <span className="flex items-center gap-2">
                        <Link2 className="h-3.5 w-3.5" />
                        {d.name} — {d.creditor}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        ) : (
          <p className="text-[12px] text-text-muted">
            {txf.noActiveDebts}{" "}
            <a href="/finance/debts" className="text-brand underline">
              {txf.recordDebt}
            </a>
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="grid gap-1.5">
          <Label>{txf.principalPaid}</Label>
          <Input
            type="number"
            step="any"
            {...register("capitalAmount", { valueAsNumber: true })}
            className="font-mono"
          />
        </div>
        <div className="grid gap-1.5">
          <Label>{txf.interestIncluded}</Label>
          <Input
            type="number"
            step="any"
            {...register("interestAmount", {
              valueAsNumber: true,
              onChange: (event) => onInterestChange(Number(event.target.value)),
            })}
            className="font-mono"
          />
          <p className="text-[10px] text-text-faint">{txf.interestHint}</p>
        </div>
      </div>
    </>
  );
}

/** Dropzone + existing/pending attachment chips. File state stays in the form (uploads happen on submit). */
export function TxAttachmentsField({
  existingAttachments,
  pendingFiles,
  onAddFiles,
  onRemoveFile,
}: {
  existingAttachments: string[];
  pendingFiles: PendingFile[];
  onAddFiles: (files: FileList) => void;
  onRemoveFile: (index: number) => void;
}) {
  const f = useT().finance;
  const txf = f.transactions.form;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const openFile = useOpenAuthenticatedFile();

  return (
    <div className="grid gap-1.5">
      <Label>{txf.attachments}</Label>
      <div
        className="flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border p-3 text-text-faint transition-colors hover:border-text-muted hover:text-text-muted"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (e.dataTransfer.files.length) onAddFiles(e.dataTransfer.files);
        }}
      >
        <Upload className="h-5 w-5" />
        <span className="text-[11px]">{txf.dropFiles}</span>
        <span className="text-[10px]">
          {fmt(txf.fileLimits, { count: MAX_FILES })}
        </span>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.heic,.pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {existingAttachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {existingAttachments.map((url, i) => (
            <button
              key={i}
              type="button"
              onClick={() => void openFile(url)}
              className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-1 text-[11px] text-text-muted hover:text-brand"
            >
              <FileText className="h-3 w-3" />
              {fmt(txf.attachmentName, { number: i + 1 })}
            </button>
          ))}
        </div>
      )}
      {pendingFiles.length > 0 && (
        <div className="grid grid-cols-5 gap-2">
          {pendingFiles.map((pf, i) => (
            <div
              key={i}
              className="group relative flex h-14 items-center justify-center rounded-md border border-border bg-surface-2"
            >
              {pf.preview ? (
                <img
                  src={pf.preview}
                  alt=""
                  className="h-full w-full rounded-md object-cover"
                />
              ) : (
                <FileText className="h-5 w-5 text-text-faint" />
              )}
              <button
                type="button"
                className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger-strong text-white opacity-0 transition-opacity group-hover:opacity-100"
                aria-label={txf.removeFile}
                onClick={() => onRemoveFile(i)}
              >
                <X className="h-2.5 w-2.5" />
              </button>
              <span className="absolute bottom-0 left-0 right-0 truncate rounded-b-md bg-black/50 px-1 text-[8px] text-white">
                {pf.file.name}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** addFiles validation shared by drop + picker. */
export function appendValidFiles(
  current: PendingFile[],
  fileList: FileList,
): PendingFile[] {
  const newFiles: PendingFile[] = [];
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    if (!file) continue;
    if (current.length + newFiles.length >= MAX_FILES) break;
    if (!ACCEPTED_TYPES.includes(file.type)) continue;
    if (file.size > MAX_FILE_SIZE) continue;
    const pf: PendingFile = { file };
    if (file.type.startsWith("image/")) {
      pf.preview = URL.createObjectURL(file);
    }
    newFiles.push(pf);
  }
  return [...current, ...newFiles];
}
