import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import type { TimeEntry } from "@timeflow/shared";
import { workPeriodLabel } from "../../../components/tf/WorkPeriodControl";
import {
  formatDurationClock,
  formatMoneyExact,
} from "../../../lib/format-display";
import { displayLocale } from "../../../lib/locale";
import { amountCents } from "../../../lib/money";
import { t } from "../../../lib/i18n";

export function ProjectSessions({
  entries,
  period,
  projectId,
  clientId,
  currency,
  seconds,
  cents,
}: {
  entries: TimeEntry[];
  period: string;
  projectId: string;
  clientId: string;
  currency: string;
  seconds: number;
  cents: number;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ above: false, below: false });
  const updateEdges = useCallback(() => {
    const el = scrollRef.current;
    const above = el != null && el.scrollTop > 1;
    const below =
      el != null && el.scrollHeight - el.clientHeight - el.scrollTop > 1;
    setEdges((previous) =>
      previous.above === above && previous.below === below
        ? previous
        : { above, below },
    );
  }, []);

  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    updateEdges();
  }, [projectId, period, updateEdges]);

  useLayoutEffect(() => {
    updateEdges();
    const el = scrollRef.current;
    if (!el) return;
    // Content can reflow after font loading or viewport changes, without a scroll event.
    const observer = new ResizeObserver(updateEdges);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [entries, updateEdges]);

  const params = new URLSearchParams({
    period,
    project: projectId,
    client: clientId,
  });
  return (
    <section
      className="card tf-project-sessions"
      aria-labelledby="project-sessions-heading"
    >
      <div className="tf-session-heading">
        <div>
          <h2 id="project-sessions-heading" className="tf-section-heading">
            {t.projectDetail.periodSessions}
          </h2>
          <p>
            {t.log.sessionsCount.replace("{count}", String(entries.length))} ·{" "}
            {workPeriodLabel(period)}
          </p>
        </div>
        <Link to={`/log?${params}`} className="btn btn-light hover">
          {t.projectDetail.viewLog}
        </Link>
      </div>
      {entries.length === 0 ? (
        <p className="tf-session-empty">{t.timer.emptyShort}</p>
      ) : (
        <>
          <p className="sr-only" id="project-sessions-scroll-help">
            {t.projectDetail.scrollSessionsHelp}
          </p>
          <div
            className="tf-session-scroll-frame"
            data-more-above={edges.above}
            data-more-below={edges.below}
          >
            <div
              ref={scrollRef}
              className="tf-session-scroll scroll-hidden"
              role="region"
              aria-label={t.projectDetail.periodSessions}
              aria-describedby="project-sessions-scroll-help"
              tabIndex={edges.above || edges.below ? 0 : undefined}
              onScroll={updateEdges}
            >
              <table className="tf-session-table">
                <thead>
                  <tr>
                    <th scope="col">{t.timer.description}</th>
                    <th scope="col">{t.log.exactDuration}</th>
                    <th scope="col">
                      {t.invoices.amount} · {currency}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const duration = Math.max(
                      0,
                      Math.floor((entry.endedAt! - entry.startedAt) / 1000),
                    );
                    const billable =
                      entry.billable && entry.hourlyRateCents != null;
                    const amount = billable
                      ? amountCents(duration, entry.hourlyRateCents!)
                      : 0;
                    return (
                      <tr key={entry.id}>
                        <td>
                          <span className="tf-session-description">
                            {entry.description || "—"}
                          </span>
                          <span className="tf-session-meta">
                            {format(entry.startedAt, "d MMM yyyy · HH:mm", {
                              locale: displayLocale,
                            })}
                            {" · "}
                            {billable
                              ? t.projectDetail.recordedRate
                                  .replace(
                                    "{rate}",
                                    formatMoneyExact(
                                      entry.hourlyRateCents!,
                                      currency,
                                    ),
                                  )
                                  .replace("{currency}", currency)
                              : t.projectDetail.nonBillable}
                          </span>
                        </td>
                        <td className="fig tf-session-duration">
                          {formatDurationClock(duration)}
                        </td>
                        <td className="fig tf-session-amount">
                          <strong>{formatMoneyExact(amount, currency)}</strong>
                          <span className="tf-session-meta">
                            {billable
                              ? entry.invoicedAt == null
                                ? t.billing.unbilled
                                : t.billing.includedInInvoices
                              : t.projectDetail.nonBillable}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="tf-session-total">
            <span>{t.projectDetail.sessionTotal}</span>
            <strong className="fig tf-session-duration">
              {formatDurationClock(seconds)}
            </strong>
            <strong className="fig tf-session-amount">
              {formatMoneyExact(cents, currency)} {currency}
            </strong>
          </div>
        </>
      )}
    </section>
  );
}
