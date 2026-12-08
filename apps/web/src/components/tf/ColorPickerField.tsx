import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Pipette } from "lucide-react";
import { cn } from "../../lib/cn";
import { hexToHsv, hsvToHex, normalizeHex } from "../../lib/color-utils";
import {
  isPresetProjectColor,
  PROJECT_COLOR_SWATCHES,
} from "../../lib/project-colors";
import { t } from "../../lib/i18n";

type ColorPickerFieldProps = {
  value: string;
  onChange: (color: string) => void;
  swatches?: readonly string[];
};

type PanelPos = { top: number; left: number };

function usePanelPosition(
  open: boolean,
  anchorRef: RefObject<HTMLButtonElement | null>,
) {
  const [pos, setPos] = useState<PanelPos | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }

    function update() {
      const el = anchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const panelWidth = 248;
      const margin = 12;
      let left = rect.left;
      if (left + panelWidth > window.innerWidth - margin) {
        left = window.innerWidth - panelWidth - margin;
      }
      left = Math.max(margin, left);
      setPos({ top: rect.bottom + 8, left });
    }

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchorRef]);

  return pos;
}

function ColorPickerPanel({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (color: string) => void;
  onClose: () => void;
}) {
  const color = normalizeHex(value);
  const initial = hexToHsv(color);
  const [hue, setHue] = useState(initial.h);
  const [sat, setSat] = useState(initial.s);
  const [val, setVal] = useState(initial.v);
  const [hexInput, setHexInput] = useState(color.slice(1));
  const svRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  useEffect(() => {
    const next = hexToHsv(normalizeHex(value));
    setHue(next.h);
    setSat(next.s);
    setVal(next.v);
    setHexInput(normalizeHex(value).slice(1));
  }, [value]);

  function emit(h: number, s: number, v: number) {
    const hex = hsvToHex(h, s, v);
    onChange(hex);
    setHexInput(hex.slice(1));
  }

  function pickSv(clientX: number, clientY: number) {
    const rect = svRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const nextS = x * 100;
    const nextV = (1 - y) * 100;
    setSat(nextS);
    setVal(nextV);
    emit(hue, nextS, nextV);
  }

  function onSvPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pickSv(e.clientX, e.clientY);
  }

  function onSvPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    pickSv(e.clientX, e.clientY);
  }

  function onSvPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    dragging.current = false;
    e.currentTarget.releasePointerCapture(e.pointerId);
  }

  return (
    <div className="color-picker-panel">
      <div
        ref={svRef}
        className="color-picker-sv"
        style={{ backgroundColor: hsvToHex(hue, 100, 100) }}
        onPointerDown={onSvPointerDown}
        onPointerMove={onSvPointerMove}
        onPointerUp={onSvPointerUp}
        role="presentation"
      >
        <div className="color-picker-sv-white" />
        <div className="color-picker-sv-black" />
        <span
          className="color-picker-sv-thumb"
          style={{
            left: `${sat}%`,
            top: `${100 - val}%`,
            background: hsvToHex(hue, sat, val),
          }}
        />
      </div>

      <input
        type="range"
        min={0}
        max={360}
        step={1}
        value={Math.round(hue)}
        className="color-picker-hue"
        aria-label={t.projects.customColor}
        onChange={(e) => {
          const nextHue = Number(e.target.value);
          setHue(nextHue);
          emit(nextHue, sat, val);
        }}
      />

      <div className="color-picker-hex-row">
        <span
          className="color-picker-preview"
          style={{ background: hsvToHex(hue, sat, val) }}
          aria-hidden
        />
        <div className="color-picker-hex-field">
          <span className="text-[13px] font-semibold text-[var(--ink-3)]">
            #
          </span>
          <input
            className="fig min-w-0 flex-1 bg-transparent text-[13.5px] font-semibold uppercase outline-none"
            value={hexInput}
            maxLength={6}
            spellCheck={false}
            onChange={(e) => {
              const raw = e.target.value
                .replace(/[^0-9A-Fa-f]/g, "")
                .slice(0, 6);
              setHexInput(raw);
              if (raw.length === 6) {
                const hex = normalizeHex(`#${raw}`);
                const hsv = hexToHsv(hex);
                setHue(hsv.h);
                setSat(hsv.s);
                setVal(hsv.v);
                onChange(hex);
              }
            }}
          />
        </div>
        <button
          type="button"
          className="btn btn-light btn-sm hover"
          onClick={onClose}
        >
          {t.common.done}
        </button>
      </div>
    </div>
  );
}

export function ColorPickerField({
  value,
  onChange,
  swatches = PROJECT_COLOR_SWATCHES,
}: ColorPickerFieldProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const customRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pos = usePanelPosition(customOpen, customRef);
  const normalized = normalizeHex(value);
  const isCustom = !isPresetProjectColor(normalized, swatches);

  useEffect(() => {
    if (!customOpen) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (customRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setCustomOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [customOpen]);

  const panel =
    customOpen && pos ? (
      <div
        ref={panelRef}
        className="color-picker-popover card"
        style={{ top: pos.top, left: pos.left }}
      >
        <ColorPickerPanel
          value={normalized}
          onChange={onChange}
          onClose={() => setCustomOpen(false)}
        />
      </div>
    ) : null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        {swatches.map((c) => (
          <button
            key={c}
            type="button"
            className={cn(
              "swatch hover",
              normalized === c.toUpperCase() && "sel",
            )}
            style={{ background: c }}
            aria-label={c}
            onClick={() => {
              onChange(c);
              setCustomOpen(false);
            }}
          />
        ))}
        <button
          ref={customRef}
          type="button"
          className={cn(
            "swatch color-picker-custom hover",
            (isCustom || customOpen) && "sel",
          )}
          style={{ background: isCustom ? normalized : "var(--inset)" }}
          aria-label={t.projects.customColor}
          aria-expanded={customOpen}
          onClick={() => setCustomOpen((o) => !o)}
        >
          {!isCustom ? (
            <Pipette
              className="h-4 w-4 text-[var(--ink-3)]"
              strokeWidth={2}
              aria-hidden
            />
          ) : null}
        </button>
      </div>
      <p className="mt-2 text-xs text-[var(--ink-3)]">
        {t.projects.customColorHint}
      </p>
      {panel
        ? createPortal(
            panel,
            customRef.current?.closest('[role="dialog"]') ?? document.body,
          )
        : null}
    </>
  );
}
