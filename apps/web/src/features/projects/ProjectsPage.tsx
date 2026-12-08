import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Plus } from "lucide-react";
import type { ProjectCreate, ProjectWithClient } from "@timeflow/shared";
import { TfTopbar } from "../../components/tf/TfTopbar";
import { Segmented } from "../../components/tf/Segmented";
import { formatDurationHuman } from "../../lib/format-display";
import {
  WorkPeriodControl,
  useWorkPeriod,
  workPeriodLabel,
} from "../../components/tf/WorkPeriodControl";
import { entriesInWorkPeriod } from "../../lib/work-period";
import { exactAmountsLabel } from "../../lib/invoice-totals";
import {
  workByProject,
  projectAmountsByCurrency,
} from "../../lib/project-stats";
import { t } from "../../lib/i18n";
import { useClients } from "../clients/hooks/useClients";
import { useTimeEntries } from "../timer/hooks/useTimer";
import { useRunningEntry } from "../timer/hooks/useTimer";
import {
  useCreateProject,
  useProjects,
  useUpdateProject,
} from "./hooks/useProjects";
import { ProjectCard } from "./components/ProjectCard";
import { ProjectFormModal } from "./components/ProjectFormModal";
import { ProjectWizardModal } from "./components/ProjectWizardModal";

const DEFAULT_COLOR = "#C96442";
type Filter = "all" | "active" | "unbilled" | "archived";

export function ProjectsPage() {
  const location = useLocation();
  const [period, setPeriod] = useWorkPeriod();

  const projectQuery = useProjects();
  const { data: projects = [] } = projectQuery;
  const { data: clients = [] } = useClients();
  const entryQuery = useTimeEntries();
  const { data: entries = [] } = entryQuery;
  const isLoading = projectQuery.isLoading || entryQuery.isLoading;
  const isError = projectQuery.isError || entryQuery.isError;
  const { data: running } = useRunningEntry();
  const create = useCreateProject();
  const update = useUpdateProject();

  const [filter, setFilter] = useState<Filter>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectWithClient | null>(null);

  const work = useMemo(
    () => workByProject(entriesInWorkPeriod(entries, period)),
    [entries, period],
  );

  useEffect(() => {
    const state = location.state as { create?: boolean } | null;
    if (state?.create) {
      setEditing(null);
      setModalOpen(true);
      window.history.replaceState({}, "");
    }
  }, [location.state]);

  const clientIds = new Set(projects.map((p) => p.clientId));
  const totalSeconds = projects.reduce(
    (sum, project) => sum + (work.get(project.id)?.seconds ?? 0),
    0,
  );
  const amountsFor = (key: "unbilledCents" | "billableCents") =>
    projectAmountsByCurrency(
      projects,
      new Map(
        projects.map((project) => [
          project.id,
          work.get(project.id)?.[key] ?? 0,
        ]),
      ),
    );
  const moneyLabel = exactAmountsLabel;
  const unbilledAmounts = amountsFor("unbilledCents");
  const earnedAmounts = amountsFor("billableCents");

  const filtered = projects.filter((p) => {
    if (filter === "archived") return p.archivedAt != null;
    if (filter === "active") return p.archivedAt == null;
    if (filter === "unbilled")
      return (work.get(p.id)?.unbilledSeconds ?? 0) > 0;
    return true;
  });

  async function handleSave(body: ProjectCreate, id?: string) {
    if (id) await update.mutateAsync({ id, body });
    else await create.mutateAsync(body);
    setModalOpen(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TfTopbar
        title={t.nav.projects}
        subtitle={`${projects.length} ${t.nav.projects.toLowerCase()} · ${clientIds.size} ${t.nav.clients.toLowerCase()}`}
        actions={
          <>
            <button
              type="button"
              className="btn btn-dark hover lift"
              disabled={!clients.length}
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden />
              {t.foco.newProject}
            </button>
          </>
        }
      />

      <div className="tf-body scroll flex-1">
        <WorkPeriodControl period={period} onChange={setPeriod} />
        <p className="tf-metric-note">
          {t.billing.periodHelp} {t.billing.workValueHelp}
        </p>
        <div className="tf-toolbar">
          <Segmented
            value={filter}
            onChange={(v) => setFilter(v as Filter)}
            options={[
              { id: "all", label: t.projects.filterAll },
              { id: "active", label: t.projects.active },
              { id: "unbilled", label: t.projects.unbilled },
              { id: "archived", label: t.projects.filterArchived },
            ]}
          />
        </div>
        {!isLoading && !isError ? (
          <div className="tf-summary-strip tf-work-summary">
            <StatTile
              label={t.billing.unbilled}
              value={moneyLabel(unbilledAmounts)}
              accent="amber"
            />
            <StatTile
              label={t.billing.hoursInPeriod.replace(
                "{period}",
                workPeriodLabel(period),
              )}
              value={formatDurationHuman(totalSeconds)}
            />
            <StatTile
              label={t.billing.workValue}
              value={moneyLabel(earnedAmounts)}
            />
          </div>
        ) : null}

        {isError ? (
          <p role="alert">
            {t.billing.loadError}{" "}
            <button
              className="btn btn-light"
              onClick={() => {
                void projectQuery.refetch();
                void entryQuery.refetch();
              }}
            >
              {t.billing.retry}
            </button>
          </p>
        ) : isLoading ? (
          <p className="text-sm text-[var(--ink-3)]">{t.common.loading}</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-[var(--ink-3)]">{t.projects.empty}</p>
        ) : (
          <div className="tf-entity-grid">
            {filtered.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                seconds={work.get(project.id)?.seconds ?? 0}
                earnedCents={work.get(project.id)?.billableCents ?? 0}
                unbilledCents={work.get(project.id)?.unbilledCents ?? 0}
                unbilledSeconds={work.get(project.id)?.unbilledSeconds ?? 0}
                period={period}
                isRunning={running?.projectId === project.id}
              />
            ))}
          </div>
        )}
      </div>

      {editing ? (
        <ProjectFormModal
          open={modalOpen}
          project={editing}
          clients={clients}
          defaultColor={DEFAULT_COLOR}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          loading={create.isPending || update.isPending}
        />
      ) : (
        <ProjectWizardModal
          open={modalOpen}
          clients={clients}
          projects={projects}
          defaultColor={DEFAULT_COLOR}
          onClose={() => setModalOpen(false)}
          onSave={(body) => handleSave(body)}
          loading={create.isPending}
        />
      )}
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "amber";
}) {
  return (
    <div className="card flex flex-col justify-center px-[18px] py-[14px]">
      <span className="eyebrow text-[10px]">{label}</span>
      <span
        className="fig mt-1.5 text-2xl font-extrabold"
        style={{ color: accent === "amber" ? "var(--amber)" : "var(--ink)" }}
      >
        {value}
      </span>
    </div>
  );
}
