import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { format } from "date-fns";
import { Calendar, ChevronDown } from "lucide-react";
import { cn } from "../../../lib/cn";
import { TfSelect } from "../../../components/tf/TfSelect";
import { t } from "../../../lib/i18n";
import {
  logRangeLabel,
  presetThisMonth,
  presetThisWeek,
  presetToday,
  rangesEqual,
  type LogRange,
} from "../lib/log-range";

type LogRangePickerProps = {
  value: LogRange;
  onChange: (range: LogRange) => void;
};

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = Array.from(
  { length: CURRENT_YEAR - 2018 + 2 },
  (_, i) => 2018 + i,
);

type MenuPos = { top: number; left: number; width: number };

export function LogRangePicker({ value, onChange }: LogRangePickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<MenuPos | null>(null);

  const [dayDraft, setDayDraft] = useState(format(new Date(), "yyyy-MM-dd"));
  const [weekDraft, setWeekDraft] = useState(format(new Date(), "yyyy-MM-dd"));
  const [monthDraft, setMonthDraft] = useState(format(new Date(), "yyyy-MM"));
  const [yearDraft, setYearDraft] = useState(String(CURRENT_YEAR));
  const [rangeFromDraft, setRangeFromDraft] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );
  const [rangeToDraft, setRangeToDraft] = useState(
    format(new Date(), "yyyy-MM-dd"),
  );

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    function update() {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const width = 300;
      const left = Math.min(
        Math.max(12, rect.right - width),
        window.innerWidth - width - 12,
      );
      setPos({ top: rect.bottom + 6, left, width });
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function pick(range: LogRange) {
    onChange(range);
    setOpen(false);
  }

  function applyDay() {
    pick({ kind: "day", date: dayDraft });
  }

  function applyWeek() {
    pick({ kind: "week", date: weekDraft });
  }

  function applyMonth() {
    const [y, m] = monthDraft.split("-").map(Number);
    if (!y || !m) return;
    pick({ kind: "month", year: y, month: m });
  }

  function applyYear() {
    const y = Number(yearDraft);
    if (!y) return;
    pick({ kind: "year", year: y });
  }

  function applyRange() {
    pick({ kind: "range", from: rangeFromDraft, to: rangeToDraft });
  }

  const presets: { range: LogRange; label: string }[] = [
    { range: presetToday(), label: t.timer.today },
    { range: presetThisWeek(), label: t.timer.thisWeek },
    { range: presetThisMonth(), label: t.timer.thisMonth },
    { range: { kind: "all" }, label: t.log.rangeAllTime },
  ];

  const menu =
    open && pos ? (
      <div
        ref={menuRef}
        className="log-range-menu log-range-menu--portal scroll-hidden"
        style={{ top: pos.top, left: pos.left, width: pos.width }}
        role="menu"
      >
        <div className="log-range-section">
          <p className="log-range-section-label">{t.log.rangeQuick}</p>
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              role="menuitem"
              className={cn(
                "log-range-item",
                rangesEqual(value, p.range) && "active",
              )}
              onClick={() => pick(p.range)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="log-range-divider" />

        <div className="log-range-section">
          <p className="log-range-section-label">{t.log.rangePick}</p>

          <div className="log-range-field-block">
            <span className="log-range-field-label">{t.log.rangePickDay}</span>
            <div className="log-range-input-row">
              <input
                type="date"
                className="input log-range-date"
                value={dayDraft}
                onChange={(e) => setDayDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-dark hover log-range-apply"
                onClick={applyDay}
              >
                {t.log.rangeApply}
              </button>
            </div>
          </div>

          <div className="log-range-field-block">
            <span className="log-range-field-label">{t.log.rangePickWeek}</span>
            <div className="log-range-input-row">
              <input
                type="date"
                className="input log-range-date"
                value={weekDraft}
                onChange={(e) => setWeekDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-dark hover log-range-apply"
                onClick={applyWeek}
              >
                {t.log.rangeApply}
              </button>
            </div>
          </div>

          <div className="log-range-field-block">
            <span className="log-range-field-label">
              {t.log.rangePickMonth}
            </span>
            <div className="log-range-input-row">
              <input
                type="month"
                className="input log-range-date"
                value={monthDraft}
                onChange={(e) => setMonthDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-dark hover log-range-apply"
                onClick={applyMonth}
              >
                {t.log.rangeApply}
              </button>
            </div>
          </div>

          <div className="log-range-field-block">
            <span className="log-range-field-label">{t.log.rangePickYear}</span>
            <div className="log-range-input-row">
              <TfSelect
                className="log-range-date"
                value={yearDraft}
                displayValue={yearDraft}
                onChange={(e) => setYearDraft(e.target.value)}
              >
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </TfSelect>
              <button
                type="button"
                className="btn btn-dark hover log-range-apply"
                onClick={applyYear}
              >
                {t.log.rangeApply}
              </button>
            </div>
          </div>

          <div className="log-range-field-block">
            <span className="log-range-field-label">{t.log.rangeCustom}</span>
            <span className="log-range-sub-label">{t.log.rangeFrom}</span>
            <input
              type="date"
              className="input log-range-date"
              value={rangeFromDraft}
              onChange={(e) => setRangeFromDraft(e.target.value)}
            />
            <span className="log-range-sub-label">{t.log.rangeTo}</span>
            <div className="log-range-input-row">
              <input
                type="date"
                className="input log-range-date"
                value={rangeToDraft}
                onChange={(e) => setRangeToDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-dark hover log-range-apply"
                onClick={applyRange}
              >
                {t.log.rangeApply}
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="pill hover log-range-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        <Calendar
          className="h-[15px] w-[15px] text-[var(--ink-3)]"
          aria-hidden
        />
        <span>{logRangeLabel(value)}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 text-[var(--ink-3)] transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
}
