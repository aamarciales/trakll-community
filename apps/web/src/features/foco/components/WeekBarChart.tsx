type WeekBarChartProps = {
  days: { label: string; seconds: number }[];
  todayIndex?: number;
};

/** Week bars — max height relative to week peak (Hoy.html). */
export function WeekBarChart({ days, todayIndex }: WeekBarChartProps) {
  const max = Math.max(...days.map((d) => d.seconds), 1);
  const highlight = todayIndex ?? days.length - 1;

  return (
    <div className="flex min-h-[56px] flex-1 items-end gap-2">
      {days.map((d, i) => {
        const h = d.seconds / max;
        const isToday = i === highlight;
        return (
          <div
            key={`${d.label}-${i}`}
            className="flex h-full flex-1 flex-col items-center justify-end gap-[7px]"
          >
            <div
              className="w-full max-w-6 rounded-md"
              style={{
                height: `${Math.max(h * 100, 6)}%`,
                backgroundColor: isToday ? "var(--ink)" : "#DEDEE0",
              }}
            />
            <span
              className={`text-[11px] font-semibold ${isToday ? "text-[var(--ink)]" : "text-[var(--ink-3)]"}`}
            >
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
