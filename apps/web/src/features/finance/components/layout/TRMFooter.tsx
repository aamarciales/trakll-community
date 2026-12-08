import { format } from "date-fns";
import { displayLocale } from "../../lib/locale";
import { cn } from "@finance/lib/utils";
import { formatTRM } from "@finance/lib/format";
import { useFxRates } from "@finance/hooks/useFxRates";
import { useForex } from "@finance/hooks/useForex";
import { getFinanceCurrency, getFinanceFxSourceLabel } from "@timeflow/shared";
import { useT } from "../../../../lib/i18n";

interface TRMFooterProps {
  className?: string;
}

export function TRMFooter({ className }: TRMFooterProps) {
  const t = useT();
  const f = t.finance;
  const {
    secondaryCurrency,
    secondaryRate,
    source,
    loading,
    isManualOverride,
  } = useFxRates();
  const { eurToUsd } = useForex();
  const today = format(new Date(), "d MMM", { locale: displayLocale });
  const isOffline = source === "manual" && !isManualOverride;
  const meta = getFinanceCurrency(secondaryCurrency);

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-surface p-3 text-xs",
        className,
      )}
    >
      <div className="mb-1 text-[10.5px] uppercase tracking-[0.08em] text-text-faint">
        {f.settings.fxRateToday} · {today}
      </div>
      <div
        className={cn("font-mono text-[14px]", isOffline && "text-text-muted")}
      >
        {loading
          ? t.common.loading
          : `${formatTRM(secondaryRate)} ${secondaryCurrency}`}
        {(isOffline || isManualOverride) && !loading && (
          <span className="ml-1 text-[11px] text-text-faint">
            ({isManualOverride ? f.settings.fxManual : f.settings.fxOffline})
          </span>
        )}
      </div>
      <div className="font-mono text-[11px] text-text-muted">
        EUR/USD: {eurToUsd.toFixed(2)}
      </div>
      <div className="mt-1 text-[10.5px] text-text-faint">
        {getFinanceFxSourceLabel(meta.fxSource)}
      </div>
    </div>
  );
}
