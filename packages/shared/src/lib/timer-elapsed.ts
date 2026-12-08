/** Elapsed seconds for a running or finished time entry. */
export function runningElapsedSeconds(
  entry: {
    startedAt: number;
    endedAt: number | null;
    pausedAt: number | null;
  },
  now = Date.now(),
): number {
  if (entry.endedAt != null) {
    return Math.max(0, Math.floor((entry.endedAt - entry.startedAt) / 1000));
  }
  const end = entry.pausedAt ?? now;
  return Math.max(0, Math.floor((end - entry.startedAt) / 1000));
}

export function isTimerPaused(entry: {
  endedAt: number | null;
  pausedAt: number | null;
}): boolean {
  return entry.endedAt === null && entry.pausedAt != null;
}
