import { useEffect } from "react";
import { isDesktopMode } from "../lib/desktop-auth";
import {
  isInteractiveDragTarget,
  isTauriRuntime,
  isWindowDragZone,
  startWindowDrag,
} from "../lib/tauri-window";

/**
 * Enables moving the Tauri window from the overlay title-bar zone.
 * Requires `core:window:allow-start-dragging` in the desktop app capabilities.
 */
export function DesktopWindowChrome() {
  useEffect(() => {
    if (!isDesktopMode() || !isTauriRuntime()) return;

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (isInteractiveDragTarget(event.target)) return;
      if (!isWindowDragZone(event)) return;
      void startWindowDrag();
    };

    document.addEventListener("mousedown", onMouseDown, true);
    return () => document.removeEventListener("mousedown", onMouseDown, true);
  }, []);

  if (!isDesktopMode()) return null;

  return (
    <div
      data-tauri-drag-region
      className="desktop-drag-strip"
      onMouseDown={(event) => {
        if (event.button === 0) void startWindowDrag();
      }}
      aria-hidden
    />
  );
}
