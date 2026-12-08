/** Compact hour labels for Recharts Y-axis ticks (values are decimal hours). */
export function formatAxisHours(hours: number): string {
  if (hours <= 0) return "0";
  if (hours < 1) {
    const minutes = Math.round(hours * 60);
    return minutes === 0 ? "0" : `${minutes}m`;
  }
  const rounded = Math.round(hours * 10) / 10;
  if (Number.isInteger(rounded)) return `${rounded}h`;
  return `${rounded}h`;
}

/** Nice upper bound and explicit ticks so small totals do not produce overlapping decimals. */
export function hoursYAxisConfig(maxHours: number): {
  domain: [number, number];
  ticks?: number[];
  tickCount?: number;
} {
  if (maxHours <= 0) {
    return { domain: [0, 1], ticks: [0, 0.5, 1] };
  }
  if (maxHours < 1) {
    const domainMax = Math.max(0.25, Math.ceil(maxHours * 4) / 4);
    const step = domainMax <= 0.5 ? 0.125 : 0.25;
    const ticks: number[] = [];
    for (let t = 0; t <= domainMax + 1e-6; t += step) {
      ticks.push(Math.round(t * 1000) / 1000);
    }
    return { domain: [0, domainMax], ticks };
  }
  const domainMax = Math.max(1, Math.ceil(maxHours));
  return { domain: [0, domainMax], tickCount: 5 };
}

const chartTickStyle = {
  fill: "var(--ink-2)",
  fontSize: 11,
  className: "tnum",
} as const;

export const chartAxisTick = chartTickStyle;

export const chartMargin = { top: 8, right: 8, left: 4, bottom: 0 } as const;
