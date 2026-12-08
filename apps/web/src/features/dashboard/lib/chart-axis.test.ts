import { describe, expect, it } from "vitest";
import { formatAxisHours, hoursYAxisConfig } from "./chart-axis";

describe("formatAxisHours", () => {
  it("formats sub-hour values as minutes", () => {
    expect(formatAxisHours(0)).toBe("0");
    expect(formatAxisHours(7 / 60)).toBe("7m");
    expect(formatAxisHours(0.5)).toBe("30m");
  });

  it("formats hour values compactly", () => {
    expect(formatAxisHours(1)).toBe("1h");
    expect(formatAxisHours(2.5)).toBe("2.5h");
  });
});

describe("hoursYAxisConfig", () => {
  it("uses minute-scale ticks when max is under one hour", () => {
    const cfg = hoursYAxisConfig(7 / 60);
    expect(cfg.domain[1]).toBeGreaterThanOrEqual(0.25);
    expect(cfg.ticks?.length).toBeGreaterThan(2);
  });

  it("uses hour-scale domain for larger totals", () => {
    const cfg = hoursYAxisConfig(3.2);
    expect(cfg.domain[1]).toBe(4);
    expect(cfg.tickCount).toBe(5);
  });
});
