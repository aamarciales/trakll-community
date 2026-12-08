import { useEffect, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import {
  ShoppingCart,
  Utensils,
  Car,
  Globe,
  HeartPulse,
  BookOpen,
  Home,
  Shield,
  Heart,
  CreditCard,
  FileText,
  MoreHorizontal,
  Briefcase,
  Wallet,
  PlusCircle,
  Plane,
  Laptop,
  Music,
  Gift,
  Coffee,
  ArrowRightLeft,
  Landmark,
  Percent,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useT } from "../../../../lib/i18n";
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
import {
  createCategoryFormSchema,
  type CategoryFormValues,
} from "@finance/lib/validators";

const ICON_KEYS = [
  "shopping-cart",
  "utensils",
  "car",
  "globe",
  "heart-pulse",
  "book-open",
  "home",
  "shield",
  "heart",
  "credit-card",
  "file-text",
  "more-horizontal",
  "briefcase",
  "wallet",
  "plus-circle",
  "plane",
  "laptop",
  "music",
  "gift",
  "coffee",
  "arrow-right-left",
  "landmark",
  "percent",
] as const;

const ICON_MAP: Record<string, LucideIcon> = {
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  car: Car,
  globe: Globe,
  "heart-pulse": HeartPulse,
  "book-open": BookOpen,
  home: Home,
  shield: Shield,
  heart: Heart,
  "credit-card": CreditCard,
  "file-text": FileText,
  "more-horizontal": MoreHorizontal,
  briefcase: Briefcase,
  wallet: Wallet,
  "plus-circle": PlusCircle,
  plane: Plane,
  laptop: Laptop,
  music: Music,
  gift: Gift,
  coffee: Coffee,
  "arrow-right-left": ArrowRightLeft,
  landmark: Landmark,
  percent: Percent,
};

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: CategoryFormValues) => Promise<void>;
  editCategory?: {
    id?: number;
    name: string;
    color: string;
    icon: string;
    type: "expense" | "income";
  };
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  onSubmit,
  editCategory,
}: CategoryFormDialogProps) {
  const f = useT().finance;
  const c = f.common;
  const cat = f.categories;
  const v = f.validation;
  const categoryFormSchema = useMemo(
    () =>
      createCategoryFormSchema({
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
  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: editCategory
      ? {
          name: editCategory.name,
          color: editCategory.color,
          icon: editCategory.icon,
          type: editCategory.type,
        }
      : {
          name: "",
          color: "#2d4a3e",
          icon: "more-horizontal",
          type: "expense",
        },
  });

  useEffect(() => {
    if (editCategory) {
      reset({
        name: editCategory.name,
        color: editCategory.color,
        icon: editCategory.icon,
        type: editCategory.type,
      });
    } else {
      reset({
        name: "",
        color: "#2d4a3e",
        icon: "more-horizontal",
        type: "expense",
      });
    }
  }, [editCategory, open, reset]);

  const selectedColor = watch("color");

  async function handleFormSubmit(values: CategoryFormValues) {
    await onSubmit(values);
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl">
            {editCategory ? cat.edit : cat.new}
          </DialogTitle>
        </DialogHeader>

        <form
          key={editCategory?.id ?? "new"}
          onSubmit={handleSubmit(handleFormSubmit)}
          className="grid gap-4 py-2"
        >
          <div className="grid gap-1.5">
            <Label>{c.name}</Label>
            <Input {...register("name")} placeholder={cat.namePlaceholder} />
            {errors.name && (
              <p className="text-[12px] text-danger-strong">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{c.type}</Label>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="expense">{cat.expenses}</SelectItem>
                      <SelectItem value="income">{cat.income}</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>{cat.color}</Label>
            <Controller
              name="color"
              control={control}
              render={({ field }) => (
                <div className="flex items-center gap-3">
                  <label
                    className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border overflow-hidden"
                    style={{ backgroundColor: field.value }}
                  >
                    <input
                      type="color"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <Check className="h-4 w-4 text-white drop-shadow-sm" />
                  </label>
                  <span className="font-mono text-[13px] text-text-muted">
                    {field.value}
                  </span>
                </div>
              )}
            />
          </div>

          <div className="grid gap-1.5">
            <Label>{cat.icon}</Label>
            <Controller
              name="icon"
              control={control}
              render={({ field }) => (
                <div className="grid grid-cols-5 gap-2">
                  {ICON_KEYS.map((iconKey) => {
                    const IconComponent = ICON_MAP[iconKey];
                    const isSelected = field.value === iconKey;
                    return (
                      <button
                        key={iconKey}
                        type="button"
                        onClick={() => field.onChange(iconKey)}
                        className={`flex h-11 w-11 items-center justify-center rounded-lg border cursor-pointer transition ${
                          isSelected
                            ? `ring-2 border-transparent`
                            : "border-border"
                        }`}
                        style={
                          isSelected
                            ? {
                                backgroundColor: `${selectedColor}1a`,
                                borderColor: "transparent",
                                boxShadow: `0 0 0 2px ${selectedColor}`,
                              }
                            : undefined
                        }
                      >
                        {IconComponent && (
                          <IconComponent
                            className="h-5 w-5"
                            style={{
                              color: isSelected ? selectedColor : undefined,
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </div>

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
