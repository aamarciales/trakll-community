import { Pause, Play, Square } from "lucide-react";
import type { ReactNode } from "react";
import type { ProjectWithClient } from "@timeflow/shared";
import { Glyph } from "./Glyph";
import { formatDurationClock } from "../../lib/format-display";
import { formatMoney, amountCents } from "../../lib/money";
import { t } from "../../lib/i18n";

type TimerControls = {
  paused: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  pausePending?: boolean;
  stopPending?: boolean;
};

type GlassTimerStandbyProps = {
  mode: "standby";
  onStartRecording: () => void;
  /** Top-right label in standby header (default: no active task). */
  statusTrailing?: string;
  hint?: string;
};

type GlassTimerWorkActiveProps = TimerControls & {
  mode: "active-work";
  description: string;
  project?: ProjectWithClient;
  elapsed: number;
  rateCents: number | null;
  currency: string;
};

type GlassTimerActivityActiveProps = TimerControls & {
  mode: "active-activity";
  description: string;
  activityName: string;
  activityColor: string;
  elapsed: number;
};

export type GlassTimerProps =
  | GlassTimerStandbyProps
  | GlassTimerWorkActiveProps
  | GlassTimerActivityActiveProps;

export function GlassTimer(props: GlassTimerProps) {
  if (props.mode === "standby") {
    return (
      <StandbyTimer
        onStartRecording={props.onStartRecording}
        statusTrailing={props.statusTrailing}
        hint={props.hint}
      />
    );
  }
  if (props.mode === "active-work") {
    return <ActiveWorkTimer {...props} />;
  }
  return <ActiveActivityTimer {...props} />;
}

function TimerShell({
  glowPrimary,
  glowSecondary,
  children,
}: {
  glowPrimary: string;
  glowSecondary: string;
  children: ReactNode;
}) {
  return (
    <div className="tf-timer-wrap relative shrink-0">
      <div
        className="pointer-events-none absolute inset-px overflow-hidden rounded-[23px]"
        aria-hidden
      >
        <div
          className="absolute rounded-full"
          style={{
            top: -40,
            left: -20,
            width: 260,
            height: 200,
            background: glowPrimary,
            filter: "blur(60px)",
            opacity: 0.34,
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            bottom: -50,
            right: -10,
            width: 220,
            height: 180,
            background: glowSecondary,
            filter: "blur(64px)",
            opacity: 0.22,
          }}
        />
      </div>
      <div className="glass tf-timer-card relative rounded-[24px] px-6 py-[22px]">
        {children}
      </div>
    </div>
  );
}

function StandbyTimer({
  onStartRecording,
  statusTrailing = t.timer.noActiveTask,
  hint = t.timer.standbyHint,
}: {
  onStartRecording: () => void;
  statusTrailing?: string;
  hint?: string;
}) {
  return (
    <TimerShell glowPrimary="#B8B8BE" glowSecondary="#C7C7CC">
      <div className="mb-3.5 flex items-center gap-2">
        <span
          className="shrink-0 rounded-full bg-[var(--ink-3)]"
          style={{ width: 8, height: 8 }}
        />
        <span className="eyebrow text-[var(--ink-3)]">{t.timer.standby}</span>
        <div className="grow" />
        <span className="text-[12.5px] font-semibold text-[var(--ink-3)]">
          {statusTrailing}
        </span>
      </div>
      <p className="tf-timer-clock fig text-[60px] font-extrabold leading-[0.95] tracking-[-0.035em] text-[var(--ink-3)]">
        0:00:00
      </p>
      <p className="mt-3 text-lg font-bold text-[var(--ink-2)]">
        {t.foco.ready}
      </p>
      <p className="mt-1 text-[13.5px] text-[var(--ink-2)]">{hint}</p>
      <button
        type="button"
        className="btn btn-dark hover lift mt-[18px] flex h-[50px] w-full items-center justify-center gap-2 rounded-[15px] text-[14.5px] font-bold"
        onClick={onStartRecording}
      >
        <Play className="h-[18px] w-[18px] fill-current" aria-hidden />
        {t.timer.startRecording}
      </button>
    </TimerShell>
  );
}

function TimerHeader({
  running,
  trailing,
}: {
  running: boolean;
  trailing: ReactNode;
}) {
  return (
    <div className="mb-3.5 flex items-center gap-2">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          background: running ? "var(--rec)" : "var(--amber)",
          boxShadow: running ? "0 0 0 4px rgba(63,158,107,0.2)" : undefined,
        }}
      />
      <span
        className="eyebrow"
        style={{ color: running ? "var(--rec)" : "var(--amber)" }}
      >
        {running ? t.foco.recording : t.timer.paused}
      </span>
      <div className="grow" />
      {trailing}
    </div>
  );
}

function TimerControls({
  paused,
  onPause,
  onResume,
  onStop,
  pausePending,
  stopPending,
  stopLabel = t.foco.stopAndSave,
}: TimerControls & { stopLabel?: string }) {
  return (
    <div className="mt-[18px] flex items-center gap-[11px]">
      <button
        type="button"
        className="hover flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[15px] border border-[var(--line)] bg-[var(--card)] disabled:opacity-50"
        aria-label={paused ? t.timer.resume : t.timer.pause}
        disabled={pausePending || stopPending}
        onClick={paused ? onResume : onPause}
      >
        {paused ? (
          <Play
            className="h-5 w-5 fill-current text-[var(--ink)]"
            aria-hidden
          />
        ) : (
          <Pause
            className="h-5 w-5 fill-current text-[var(--ink)]"
            aria-hidden
          />
        )}
      </button>
      <button
        type="button"
        className="btn btn-stop hover flex h-[50px] flex-1 rounded-[15px] text-[14.5px] font-bold disabled:opacity-50"
        disabled={stopPending || pausePending}
        onClick={onStop}
      >
        <Square
          className="h-[18px] w-[18px] fill-current stroke-[0]"
          aria-hidden
        />
        {stopLabel}
      </button>
    </div>
  );
}

function ActiveWorkTimer({
  description,
  project,
  elapsed,
  rateCents,
  currency,
  paused,
  onPause,
  onResume,
  onStop,
  pausePending,
  stopPending,
}: Omit<GlassTimerWorkActiveProps, "mode">) {
  const running = !paused;
  const projectColor = project?.color ?? "#6B6B70";
  const sessionCents =
    rateCents != null && elapsed > 0 ? amountCents(elapsed, rateCents) : null;
  const rateLabel = rateCents != null ? formatMoney(rateCents, currency) : null;

  return (
    <TimerShell
      glowPrimary={projectColor}
      glowSecondary={running ? "var(--rec)" : "var(--amber)"}
    >
      <TimerHeader
        running={running}
        trailing={
          project ? (
            <div className="flex min-w-0 max-w-[55%] items-center gap-2">
              <Glyph
                label={project.name}
                color={project.color}
                size={26}
                radius={8}
              />
              <span className="truncate text-[12.5px] font-semibold text-[var(--ink-2)]">
                {project.name}
                {rateLabel ? ` · ${rateLabel}/h` : ""}
              </span>
            </div>
          ) : null
        }
      />
      <p className="tf-timer-clock fig text-[60px] font-extrabold leading-[0.95] tracking-[-0.035em] text-[var(--ink)]">
        {formatDurationClock(elapsed)}
      </p>
      <p className="mt-3 truncate text-lg font-bold text-[var(--ink)]">
        {description || t.timer.placeholder}
      </p>
      {project ? (
        <p className="mt-1 text-[13.5px] text-[var(--ink-2)]">
          {project.clientName}
          {sessionCents != null ? (
            <>
              {" · "}
              <span
                className="fig font-bold"
                style={{ color: running ? "var(--rec)" : "var(--ink-2)" }}
              >
                +{formatMoney(sessionCents, currency)}
              </span>{" "}
              {t.foco.thisSession}
            </>
          ) : null}
        </p>
      ) : null}
      <TimerControls
        paused={paused}
        onPause={onPause}
        onResume={onResume}
        onStop={onStop}
        pausePending={pausePending}
        stopPending={stopPending}
      />
    </TimerShell>
  );
}

function ActiveActivityTimer({
  description,
  activityName,
  activityColor,
  elapsed,
  paused,
  onPause,
  onResume,
  onStop,
  pausePending,
  stopPending,
}: Omit<GlassTimerActivityActiveProps, "mode">) {
  const running = !paused;

  return (
    <TimerShell
      glowPrimary={activityColor}
      glowSecondary={running ? "var(--rec)" : "var(--amber)"}
    >
      <TimerHeader
        running={running}
        trailing={
          <div className="flex min-w-0 max-w-[55%] items-center gap-2">
            <Glyph
              label={activityName}
              color={activityColor}
              size={26}
              radius={8}
            />
            <span className="truncate text-[12.5px] font-semibold text-[var(--ink-2)]">
              {activityName}
            </span>
          </div>
        }
      />
      <p className="tf-timer-clock fig text-[60px] font-extrabold leading-[0.95] tracking-[-0.035em] text-[var(--ink)]">
        {formatDurationClock(elapsed)}
      </p>
      <p className="mt-3 truncate text-lg font-bold text-[var(--ink)]">
        {description || activityName}
      </p>
      <TimerControls
        paused={paused}
        onPause={onPause}
        onResume={onResume}
        onStop={onStop}
        pausePending={pausePending}
        stopPending={stopPending}
        stopLabel={t.timer.stop}
      />
    </TimerShell>
  );
}
