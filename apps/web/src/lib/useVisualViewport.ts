import { useEffect, useState } from "react";

/** Layout box that tracks the visible viewport (shrinks when the mobile keyboard opens). */
export function useVisualViewport(active: boolean) {
  const [box, setBox] = useState(() => ({
    top: 0,
    height: typeof window !== "undefined" ? window.innerHeight : 0,
  }));

  useEffect(() => {
    if (!active) return;

    const vv = window.visualViewport;
    if (!vv) return;

    const sync = () => {
      setBox({ top: vv.offsetTop, height: vv.height });
    };

    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, [active]);

  return box;
}
