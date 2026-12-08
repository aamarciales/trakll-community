import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import type { ProjectWithClient } from "@timeflow/shared";
import { Glyph } from "../../../components/tf/Glyph";
import { ProjectDot } from "../../../components/ProjectDot";
import { cn } from "../../../lib/cn";
import { formatRatePerHour } from "../../../lib/format-display";
import { t } from "../../../lib/i18n";

type ProjectPickerProps = {
  projects: ProjectWithClient[];
  value: string | null;
  onChange: (projectId: string | null) => void;
  disabled?: boolean;
  variant?: "default" | "tf";
};

type DropdownPos = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
};

function useDropdownPosition(
  open: boolean,
  triggerRef: RefObject<HTMLButtonElement | null>,
) {
  const [pos, setPos] = useState<DropdownPos | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }

    function update() {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const margin = 12;
      const gap = 4;
      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
      const maxHeight = Math.min(480, (openUp ? spaceAbove : spaceBelow) - gap);

      const menuWidth = Math.max(rect.width, 420);
      const left = Math.min(rect.left, window.innerWidth - menuWidth - margin);
      setPos({
        left: Math.max(margin, left),
        width: menuWidth,
        top: openUp ? rect.top - gap : rect.bottom + gap,
        maxHeight: Math.max(120, maxHeight),
        openUp,
      });
    }

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, triggerRef]);

  return pos;
}

export function ProjectPicker({
  projects,
  value,
  onChange,
  disabled,
  variant = "default",
}: ProjectPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pos = useDropdownPosition(open, triggerRef);

  const selected = projects.find((p) => p.id === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const isTf = variant === "tf";
  const usePortal = isTf;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
      setQuery("");
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function select(projectId: string | null) {
    onChange(projectId);
    close();
  }

  const panel = open ? (
    <div
      ref={panelRef}
      className={cn(
        "z-[100] scroll-hidden overflow-y-auto p-2 shadow-foco-md",
        usePortal
          ? "fixed"
          : "absolute left-0 right-0 top-full mt-1 max-h-[min(16rem,50vh)]",
        isTf
          ? "card rounded-[12px] border border-[var(--line)] bg-[var(--card)]"
          : "rounded-btn border border-lg-line bg-lg-card sm:right-auto sm:w-72",
      )}
      style={
        usePortal && pos
          ? {
              top: pos.top,
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              transform: pos.openUp ? "translateY(-100%)" : undefined,
            }
          : undefined
      }
      role="listbox"
    >
      <input
        className={cn(
          "mb-2 w-full px-2 py-1.5 text-sm outline-none",
          isTf
            ? "input h-9"
            : "rounded-btn border border-lg-line bg-lg-inset focus-visible:ring-2 focus-visible:ring-lg-rec",
        )}
        placeholder={t.timer.searchProject}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={t.timer.searchProject}
        autoFocus
      />
      <button
        type="button"
        className={cn(
          "flex w-full px-2 py-1.5 text-left text-sm",
          isTf
            ? "rounded-[9px] hover:bg-[var(--inset)]"
            : "rounded-nav hover:bg-lg-inset",
        )}
        onClick={() => select(null)}
      >
        {t.timer.noProject}
      </button>
      {filtered.map((p) => (
        <button
          key={p.id}
          type="button"
          role="option"
          aria-selected={p.id === value}
          className={cn(
            "flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm",
            isTf
              ? "rounded-[9px] hover:bg-[var(--inset)]"
              : "rounded-nav hover:bg-lg-inset",
          )}
          onClick={() => select(p.id)}
        >
          {isTf ? (
            <Glyph label={p.name} color={p.color} size={22} radius={6} />
          ) : (
            <ProjectDot color={p.color} />
          )}
          <span className="min-w-0 flex-1 text-left">
            <span className="block font-semibold leading-snug">{p.name}</span>
            <span className="block text-[12px] leading-snug text-[var(--ink-3)]">
              {p.clientName} ·{" "}
              {formatRatePerHour(p.hourlyRateCents, p.clientCurrency)}
            </span>
          </span>
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="relative w-full min-w-0">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          isTf
            ? "input flex cursor-pointer items-center gap-2.5 text-left"
            : cn(
                "flex w-full min-w-0 items-center gap-2 rounded-btn border border-lg-line bg-lg-card px-3 py-2 text-sm sm:min-w-[180px] sm:w-auto",
                "hover:bg-lg-inset",
              ),
          disabled && "opacity-50",
        )}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {selected ? (
          isTf ? (
            <>
              <Glyph
                label={selected.name}
                color={selected.color}
                size={24}
                radius={7}
              />
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate font-semibold leading-snug">
                  {selected.name}
                </span>
                <span className="block truncate text-[12px] leading-snug text-[var(--ink-3)]">
                  {selected.clientName} ·{" "}
                  {formatRatePerHour(
                    selected.hourlyRateCents,
                    selected.clientCurrency,
                  )}
                </span>
              </span>
              <ChevronDown
                className="h-4 w-4 shrink-0 rotate-[-90deg] text-[var(--ink-3)]"
                aria-hidden
              />
            </>
          ) : (
            <>
              <ProjectDot color={selected.color} />
              <span className="truncate">
                {selected.name} · {selected.clientName}
              </span>
            </>
          )
        ) : (
          <>
            {isTf ? (
              <span className="flex-1 text-[var(--ink-3)]">
                {t.timer.noProject}
              </span>
            ) : (
              <span className="text-lg-ink-3">{t.timer.noProject}</span>
            )}
            {isTf ? (
              <ChevronDown
                className="h-4 w-4 shrink-0 rotate-[-90deg] text-[var(--ink-3)]"
                aria-hidden
              />
            ) : null}
          </>
        )}
        {!isTf ? (
          <ChevronDown className="ml-auto h-4 w-4 text-lg-ink-3" />
        ) : null}
      </button>
      {usePortal && panel
        ? createPortal(
            panel,
            triggerRef.current?.closest('[role="dialog"]') ?? document.body,
          )
        : panel}
    </div>
  );
}
