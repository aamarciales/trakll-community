import { cn } from "../../lib/cn";

type SegmentedProps = {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
};

export function Segmented({ options, value, onChange }: SegmentedProps) {
  return (
    <div className="seg-scroll">
      <div className="seg" role="tablist">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={value === opt.id}
            className={cn(value === opt.id && "on")}
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
