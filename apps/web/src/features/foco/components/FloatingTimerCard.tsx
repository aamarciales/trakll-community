import { Pause, Play, Square } from "lucide-react";
import type { ProjectWithClient } from "@timeflow/shared";
import { ProjectLetterAvatar } from "./ProjectLetterAvatar";
import { formatDurationClock } from "../../../lib/format-display";
import { formatMoney, amountCents } from "../../../lib/money";
import { cn } from "../../../lib/cn";
import { t } from "../../../lib/i18n";

type GlassTimerProps = {
  description: string;
  project?: ProjectWithClient;
  elapsed: number;
  rateCents: number | null;
  currency: string;
  paused: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  pausePending: boolean;
  stopPending: boolean;
};

/** B1 glass timer with project + state glow blobs. */
export function FloatingTimerCard({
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
}: GlassTimerProps) {
  const running = !paused;
  const projectColor = project?.color ?? "#6B6B70";
  const sessionCents =
    rateCents != null && elapsed > 0 ? amountCents(elapsed, rateCents) : null;
  const rateLabel = rateCents != null ? formatMoney(rateCents, currency) : null;

  return (
    <div className="relative shrink-0">
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]"
        aria-hidden
      >
        <div
          className="absolute rounded-full"
          style={{
            top: -40,
            left: -20,
            width: 260,
            height: 200,
            background: projectColor,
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
            background: running ? "var(--lg-rec)" : "var(--tf-amber)",
            filter: "blur(64px)",
            opacity: 0.22,
          }}
        />
      </div>

      <div className="lg-glass relative rounded-[24px] px-6 py-[22px]">
        <div className="mb-3.5 flex items-center gap-2">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full",
              running
                ? "bg-lg-rec shadow-[0_0_0_4px_rgba(63,158,107,0.2)]"
                : "bg-tf-amber",
            )}
          />
          <span
            className={cn(
              "lg-eyebrow text-[11px]",
              running ? "text-lg-rec" : "text-tf-amber",
            )}
          >
            {running ? t.foco.recording : t.timer.paused}
          </span>
          <div className="flex-1" />
          {project ? (
            <>
              <ProjectLetterAvatar
                name={project.name}
                color={project.color}
                size={26}
                radius={8}
              />
              <span className="text-[12.5px] font-semibold text-lg-ink-2">
                {project.name}
                {rateLabel ? ` · ${rateLabel}/h` : ""}
              </span>
            </>
          ) : null}
        </div>

        <p className="tnum text-[60px] font-extrabold leading-[0.95] tracking-[-0.035em] text-lg-ink">
          {formatDurationClock(elapsed)}
        </p>

        <p className="mt-3 truncate text-lg font-bold text-lg-ink">
          {description || t.timer.placeholder}
        </p>

        {project ? (
          <p className="mt-1 text-[13.5px] text-lg-ink-2">
            {project.clientName}
            {sessionCents != null ? (
              <>
                {" · "}
                <span
                  className={cn(
                    "tnum font-bold",
                    running ? "text-lg-rec" : "text-lg-ink-2",
                  )}
                >
                  +{formatMoney(sessionCents, currency)}
                </span>{" "}
                {t.foco.thisSession}
              </>
            ) : null}
          </p>
        ) : null}

        <div className="mt-[18px] flex items-center gap-[11px]">
          <button
            type="button"
            className="lg-hover lg-lift flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-[15px] border border-lg-line bg-lg-card disabled:opacity-50"
            aria-label={paused ? t.timer.resume : t.timer.pause}
            disabled={pausePending || stopPending}
            onClick={paused ? onResume : onPause}
          >
            {paused ? (
              <Play className="h-5 w-5 fill-current text-lg-ink" aria-hidden />
            ) : (
              <Pause className="h-5 w-5 fill-current text-lg-ink" aria-hidden />
            )}
          </button>
          <button
            type="button"
            className="lg-hover lg-lift foco-stop-btn flex h-[50px] flex-1 items-center justify-center gap-2 rounded-[15px] bg-lg-stop text-[14.5px] font-bold text-white disabled:opacity-50"
            disabled={stopPending || pausePending}
            onClick={onStop}
          >
            <Square
              className="h-[18px] w-[18px] fill-current stroke-[0]"
              aria-hidden
            />
            {t.foco.stopAndSave}
          </button>
        </div>
      </div>
    </div>
  );
}
