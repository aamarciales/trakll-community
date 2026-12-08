import { Search } from "lucide-react";
import { Input } from "@finance/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import type { Category } from "@finance/types/domain";
import { displayCategoryName } from "@finance/lib/category-display";
import { useT } from "../../../../lib/i18n";

interface TxFiltersProps {
  categories: Category[];
  period: string;
  onPeriodChange: (value: string) => void;
  categoryId: string;
  onCategoryChange: (value: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
}

export function TxFilters({
  categories,
  period,
  onPeriodChange,
  categoryId,
  onCategoryChange,
  search,
  onSearchChange,
}: TxFiltersProps) {
  const f = useT().finance;
  const c = f.common;
  const PERIODS = [
    { value: "this-month", label: f.transactions.filters.thisMonth },
    { value: "last-month", label: f.transactions.filters.lastMonth },
    { value: "last-3-months", label: f.transactions.filters.last3Months },
    { value: "all", label: f.transactions.filters.allTime },
  ];

  return (
    <div className="pt-tx-filters w-full">
      <Select value={period} onValueChange={onPeriodChange}>
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder={f.transactions.filters.period} />
        </SelectTrigger>
        <SelectContent>
          {PERIODS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={categoryId} onValueChange={onCategoryChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder={f.transactions.filters.category} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{c.all}</SelectItem>
          {categories.map((cat) => (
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

      <div className="relative flex-1 min-w-[180px]">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-faint" />
        <Input
          placeholder={f.transactions.filters.search}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>
    </div>
  );
}

/** Build YYYY-MM-DD from local year/month/day without UTC conversion. */
function localDateStr(y: number, m: number, d: number): string {
  const date = new Date(y, m, d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Convert the selected period to inclusive local calendar dates. */
export function periodToDates(period: string): {
  start?: string;
  end?: string;
} {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (period) {
    case "this-month":
      return {
        start: localDateStr(y, m, 1),
        end: localDateStr(y, m, new Date(y, m + 1, 0).getDate()),
      };
    case "last-month":
      return {
        start: localDateStr(y, m - 1, 1),
        end: localDateStr(y, m - 1, new Date(y, m, 0).getDate()),
      };
    case "last-3-months":
      return {
        start: localDateStr(y, m - 2, 1),
        end: localDateStr(y, m, new Date(y, m + 1, 0).getDate()),
      };
    default:
      return {};
  }
}
