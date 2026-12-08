import { format } from "date-fns";
import { useSearchParams } from "react-router-dom";
import { t } from "../../lib/i18n";
import { displayLocale } from "../../lib/locale";
import { currentWorkMonth, validWorkPeriod } from "../../lib/work-period";

export function useWorkPeriod() {
  const [params, setParams] = useSearchParams();
  const period = validWorkPeriod(params.get("period"));
  return [
    period,
    (value: string) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set("period", validWorkPeriod(value));
          return next;
        },
        { replace: true },
      ),
  ] as const;
}

export function workPeriodLabel(period: string) {
  if (period === "all") return t.billing.allHistory;
  const [year, month] = period.split("-").map(Number);
  return format(new Date(year!, month! - 1, 1), "MMMM yyyy", {
    locale: displayLocale,
  });
}

export function WorkPeriodControl({
  period,
  onChange,
}: {
  period: string;
  onChange: (period: string) => void;
}) {
  return (
    <div className="tf-work-period">
      <label className="text-sm font-semibold">
        {t.billing.workPeriod}
        <input
          className="input"
          type="month"
          aria-label={t.billing.workPeriod}
          value={period === "all" ? "" : period}
          onChange={(event) => {
            if (event.target.value) onChange(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="btn btn-light hover"
        aria-pressed={period === currentWorkMonth()}
        onClick={() => onChange(currentWorkMonth())}
      >
        {t.billing.thisMonth}
      </button>
      <button
        type="button"
        className="btn btn-light hover"
        aria-pressed={period === "all"}
        onClick={() => onChange("all")}
      >
        {t.billing.allHistory}
      </button>
    </div>
  );
}
