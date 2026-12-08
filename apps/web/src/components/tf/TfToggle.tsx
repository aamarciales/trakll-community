import { cn } from "../../lib/cn";

type TfToggleProps = {
  checked: boolean;
  onChange: (v: boolean) => void;
  accent?: "rec" | "ink";
  disabled?: boolean;
  "aria-label": string;
};

export function TfToggle({
  checked,
  onChange,
  accent = "ink",
  disabled,
  "aria-label": ariaLabel,
}: TfToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className="relative shrink-0 cursor-pointer border-none p-0 disabled:opacity-50"
      style={{
        width: 44,
        height: 26,
        borderRadius: 999,
        background: checked
          ? accent === "rec"
            ? "var(--rec)"
            : "var(--ink)"
          : "#D7D7DA",
        transition: "background 0.15s ease",
      }}
      onClick={() => onChange(!checked)}
    >
      <span
        className={cn(
          "absolute top-[3px] h-5 w-5 rounded-full bg-white transition-all",
        )}
        style={{ left: checked ? 21 : 3 }}
      />
    </button>
  );
}
