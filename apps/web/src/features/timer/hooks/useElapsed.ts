import { useEffect, useState } from "react";
import { runningElapsedSeconds } from "@timeflow/shared";

export function useElapsedSeconds(
  startedAt: number | undefined,
  active: boolean,
  pausedAt: number | null | undefined,
) {
  const [now, setNow] = useState(Date.now());
  const ticking = active && pausedAt == null;

  useEffect(() => {
    if (!ticking || !startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking, startedAt]);

  if (!startedAt || !active) return 0;

  return runningElapsedSeconds(
    { startedAt, endedAt: null, pausedAt: pausedAt ?? null },
    now,
  );
}
