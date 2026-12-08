import { Link } from "react-router-dom";
import type { ProjectWithClient } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { Badge } from "../../../components/tf/Badge";
import { workPeriodLabel } from "../../../components/tf/WorkPeriodControl";
import {
  formatMoneyExact,
  formatDurationHuman,
} from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type ProjectCardProps = {
  project: ProjectWithClient;
  seconds: number;
  earnedCents: number;
  unbilledCents: number;
  unbilledSeconds: number;
  period: string;
  isRunning: boolean;
};

export function ProjectCard({
  project,
  seconds,
  earnedCents,
  unbilledCents,
  unbilledSeconds,
  period,
  isRunning,
}: ProjectCardProps) {
  const currency = project.clientCurrency;
  return (
    <Link
      to={`/projects/${project.id}?period=${period}`}
      className="card lift tf-work-card"
    >
      <div className="tf-entity-card-heading flex items-center gap-3">
        <Glyph
          label={project.name}
          color={project.color}
          size={42}
          radius={13}
        />
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold">{project.name}</p>
          <p className="text-[12.5px] text-[var(--ink-2)]">
            {project.clientName}
          </p>
        </div>
        {isRunning ? <Badge variant="rec">{t.foco.recording}</Badge> : null}
      </div>
      <div className="tf-work-primary">
        <span className="text-xs text-[var(--ink-2)]">
          {t.billing.periodUnbilled.replace(
            "{period}",
            workPeriodLabel(period),
          )}
        </span>
        <p
          className="fig text-[28px] font-extrabold"
          style={{ color: unbilledCents > 0 ? "var(--amber)" : "var(--ink)" }}
        >
          {formatMoneyExact(unbilledCents, currency)}{" "}
          <small className="text-xs font-semibold">{currency}</small>
        </p>
        <span className="fig text-xs text-[var(--ink-2)]">
          {formatDurationHuman(unbilledSeconds)} · {t.billing.unbilledTime}
        </span>
      </div>
      <dl className="tf-work-breakdown">
        <div>
          <dt>{t.billing.tracked}</dt>
          <dd className="fig">{formatDurationHuman(seconds)}</dd>
        </div>
        <div>
          <dt>{t.billing.workValue}</dt>
          <dd className="fig">
            {formatMoneyExact(earnedCents, currency)} {currency}
          </dd>
        </div>
        <div>
          <dt>{t.billing.includedInInvoices}</dt>
          <dd className="fig">
            {formatMoneyExact(earnedCents - unbilledCents, currency)} {currency}
          </dd>
        </div>
      </dl>
    </Link>
  );
}
