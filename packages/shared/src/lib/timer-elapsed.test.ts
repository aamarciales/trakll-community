import { describe, expect, it } from "vitest";
import { isTimerPaused, runningElapsedSeconds } from "./timer-elapsed";

describe("runningElapsedSeconds", () => {
  it("counts elapsed while running", () => {
    const elapsed = runningElapsedSeconds(
      { startedAt: 1000, endedAt: null, pausedAt: null },
      61000,
    );
    expect(elapsed).toBe(60);
  });

  it("freezes elapsed while paused", () => {
    const elapsed = runningElapsedSeconds(
      { startedAt: 1000, endedAt: null, pausedAt: 31000 },
      999000,
    );
    expect(elapsed).toBe(30);
  });
});

describe("isTimerPaused", () => {
  it("detects paused running entry", () => {
    expect(isTimerPaused({ endedAt: null, pausedAt: 5000 })).toBe(true);
    expect(isTimerPaused({ endedAt: null, pausedAt: null })).toBe(false);
    expect(isTimerPaused({ endedAt: 9000, pausedAt: null })).toBe(false);
  });
});
