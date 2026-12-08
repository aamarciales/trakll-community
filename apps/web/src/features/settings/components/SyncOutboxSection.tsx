import { RefreshCw } from "lucide-react";
import { format } from "date-fns";
import type { SyncOutboxItem } from "@timeflow/shared";
import { Badge } from "../../../components/tf/Badge";
import { displayLocale } from "../../../lib/locale";
import { useT } from "../../../lib/i18n";
import { useRetrySync, useSyncOutbox } from "../hooks/useSyncOutbox";

const STATUS_VARIANT = {
  synced: "rec",
  failed: "stop",
  pending: "amber",
  skipped: "mute",
} as const;

export function SyncOutboxSection() {
  const t = useT();
  const { data: items = [], isLoading } = useSyncOutbox();
  const retry = useRetrySync();

  return (
    <section id="settings-sync" className="card p-[22px] tf-settings-section">
      <span className="eyebrow text-[10.5px]">{t.settings.syncTitle}</span>
      <p className="text-xs text-[var(--ink-2)]">{t.settings.syncHint}</p>
      {isLoading ? (
        <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[var(--ink-3)]">{t.settings.syncEmpty}</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item: SyncOutboxItem) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 border-b border-[var(--line)] py-[11px] last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold">
                  {item.label}
                </p>
                <p className="text-xs text-[var(--ink-2)]">
                  {format(new Date(item.updatedAt), "MMM d, HH:mm", {
                    locale: displayLocale,
                  })}
                  {item.lastError ? ` · ${item.lastError}` : ""}
                </p>
              </div>
              <Badge variant={STATUS_VARIANT[item.status]}>
                {t.settings.syncStatus[item.status]}
              </Badge>
              {item.status === "failed" && (
                <button
                  type="button"
                  className="btn btn-light btn-sm hover"
                  disabled={retry.isPending}
                  onClick={() => retry.mutate(item.id)}
                >
                  <RefreshCw
                    className="h-3.5 w-3.5"
                    strokeWidth={2.2}
                    aria-hidden
                  />
                  {t.settings.syncRetry}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
