import { useState } from "react";
import type { TimeEntry } from "@timeflow/shared";
import { entryEditPolicy } from "../lib/entry-edit-policy";

export function useTimeEntryEditGate(entry: TimeEntry | null) {
  const policy = entryEditPolicy(entry);
  const [unlocked, setUnlocked] = useState(false);

  const disabled = policy.locked && !unlocked;

  function requestUnlock(): boolean {
    if (!policy.confirmMessage) return true;
    const ok = window.confirm(policy.confirmMessage);
    if (ok) setUnlocked(true);
    return ok;
  }

  function resetUnlock() {
    setUnlocked(false);
  }

  return {
    policy,
    disabled,
    unlocked: unlocked || !policy.locked,
    requestUnlock,
    resetUnlock,
    allowEdit: () => setUnlocked(true),
  };
}
