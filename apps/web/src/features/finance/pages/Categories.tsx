import { useState } from "react";
import { Pencil, Trash2, Copy } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader } from "@finance/components/layout/PageHeader";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@finance/components/ui/tooltip";
import { CategoryFormDialog } from "@finance/components/categories/CategoryFormDialog";
import { useApi } from "@finance/lib/api";
import type { CategoryFormValues } from "@finance/lib/validators";
import type { Category } from "@finance/types/domain";
import { useT, fmt } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";
import { displayCategoryName } from "@finance/lib/category-display";

export default function CategoriesPage() {
  const t = useT();
  const f = t.finance;
  const c = f.common;
  const [formOpen, setFormOpen] = useState(false);
  const [editCategory, setEditCategory] = useState<Category | undefined>(
    undefined,
  );
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const api = useApi();
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading } = useQuery({
    queryKey: financeKeys.categories,
    queryFn: () => api.get<Category[]>("/categories"),
  });

  const expenseCategories = categories.filter((cat) => cat.type === "expense");
  const incomeCategories = categories.filter((cat) => cat.type === "income");

  const createMutation = useMutation({
    mutationFn: async (values: CategoryFormValues) => {
      await api.post("/categories", { ...values, isSystem: false });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.categories });
      toast.success(f.toasts.categoryCreated);
      closeForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      values,
    }: {
      id: number;
      values: CategoryFormValues;
    }) => {
      await api.put(`/categories/${id}`, values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.categories });
      toast.success(f.toasts.categoryUpdated);
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: financeKeys.categories });
      queryClient.invalidateQueries({ queryKey: financeKeys.transactions });
      toast.success(f.toasts.categoryDeleted);
      setDeleteTarget(null);
    },
  });

  async function handleCreate(values: CategoryFormValues) {
    createMutation.mutate(values);
  }

  async function handleEdit(values: CategoryFormValues) {
    if (!editCategory?.id) return;
    updateMutation.mutate({ id: editCategory.id, values });
  }

  async function handleDelete() {
    if (!deleteTarget?.id) return;
    deleteMutation.mutate(deleteTarget.id);
  }

  function closeForm() {
    setFormOpen(false);
    setEditCategory(undefined);
  }

  return (
    <>
      <PageHeader
        title={f.categories.title}
        subtitle={f.categories.subtitle}
        actions={
          <Button onClick={() => setFormOpen(true)} className="gap-1.5">
            {f.categories.new}
          </Button>
        }
      />

      {isLoading ? (
        <div className="py-10 text-center text-text-muted">{c.loading}</div>
      ) : (
        <div className="space-y-8">
          <CategoryGroup
            title={f.categories.expenses}
            items={expenseCategories}
            onEdit={setEditCategory}
            onDelete={setDeleteTarget}
            onDuplicate={(cat) =>
              createMutation.mutate({
                name: `${cat.name} (copia)`,
                color: cat.color,
                icon: cat.icon,
                type: cat.type,
              })
            }
            f={f}
          />
          <CategoryGroup
            title={f.categories.income}
            items={incomeCategories}
            onEdit={setEditCategory}
            onDelete={setDeleteTarget}
            onDuplicate={(cat) =>
              createMutation.mutate({
                name: `${cat.name} (copia)`,
                color: cat.color,
                icon: cat.icon,
                type: cat.type,
              })
            }
            f={f}
          />
        </div>
      )}

      <CategoryFormDialog
        open={formOpen || !!editCategory}
        onOpenChange={(open) => {
          if (!open) closeForm();
        }}
        onSubmit={editCategory ? handleEdit : handleCreate}
        editCategory={editCategory}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fmt(f.categories.deleteTitleNamed, {
                name: deleteTarget?.name ?? "",
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {f.categories.deleteBodyReassign}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? f.categories.deleting : c.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function CategoryGroup({
  title,
  items,
  onEdit,
  onDelete,
  onDuplicate,
  f,
}: {
  title: string;
  items: Category[];
  onEdit: (c: Category) => void;
  onDelete: (c: Category) => void;
  onDuplicate: (c: Category) => void;
  f: ReturnType<typeof useT>["finance"];
}) {
  const c = f.common;
  return (
    <div>
      <h3 className="mb-3 pt-section-heading">{title}</h3>
      <div className="pt-panel overflow-hidden divide-y divide-border">
        {items.map((cat) => (
          <div
            key={cat.id}
            className="group grid grid-cols-[12px_minmax(0,1fr)_auto] gap-3 items-center px-4 py-2 hover:bg-surface-2"
          >
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ backgroundColor: cat.color }}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium break-words">
                {displayCategoryName(cat.name, cat.isSystem)}
              </p>
              {cat.isSystem && (
                <span className="text-xs text-text-muted">
                  {f.categories.system}
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2"
                    onClick={() => onDuplicate(cat)}
                    aria-label={c.duplicate}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>{f.categories.duplicate}</TooltipContent>
              </Tooltip>
              <button
                type="button"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2"
                onClick={() => onEdit(cat)}
                aria-label={c.edit}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              {cat.isSystem ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex h-11 w-11 items-center justify-center text-text-faint cursor-not-allowed">
                      <Trash2 className="h-3.5 w-3.5" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {f.categories.protectedSystem}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-btn)] text-text-muted hover:bg-surface-2"
                  onClick={() => onDelete(cat)}
                  aria-label={c.delete}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
