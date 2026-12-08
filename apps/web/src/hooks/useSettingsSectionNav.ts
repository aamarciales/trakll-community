import { useEffect, useRef, useState } from "react";

export type SettingsNavItem = {
  id: string;
  label: string;
  target: string;
};

/** Scroll-spy + section jump for Track-style settings layouts. */
export function useSettingsSectionNav(
  nav: SettingsNavItem[],
  initialSection: string,
  navigationOutsideScroller = false,
) {
  const [activeSection, setActiveSection] = useState(initialSection);
  const scrollRef = useRef<HTMLDivElement>(null);
  const programmaticScrollRef = useRef(false);

  function findScrollParent(el: HTMLElement): HTMLElement | null {
    let node: HTMLElement | null = el.parentElement;
    while (node) {
      const { overflowY } = getComputedStyle(node);
      if (
        (overflowY === "auto" || overflowY === "scroll") &&
        node.scrollHeight > node.clientHeight + 1
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return document.scrollingElement instanceof HTMLElement
      ? document.scrollingElement
      : null;
  }

  function getScroller(): HTMLElement | null {
    const probe =
      document.getElementById(nav[0]?.target ?? "") ?? scrollRef.current;
    if (!probe) return scrollRef.current;
    return findScrollParent(probe) ?? scrollRef.current;
  }

  function stickyNavOffset(): number {
    // Only subtract navigation that overlays the actual scrolling pane.
    if (navigationOutsideScroller) return 12;
    const shell = document.querySelector(".tf-settings-nav-shell");
    const scroller = getScroller();
    return shell &&
      scroller?.contains(shell) &&
      getComputedStyle(shell).position === "sticky"
      ? shell.getBoundingClientRect().height + 6
      : 12;
  }

  function syncTabStrip(section: string) {
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const tab = document.querySelector(
      `[data-settings-tab="${section}"]`,
    ) as HTMLElement | null;
    const navEl = tab?.closest(".tf-settings-nav") as HTMLElement | null;
    if (!tab || !navEl) return;
    const left = tab.offsetLeft - (navEl.clientWidth - tab.offsetWidth) / 2;
    navEl.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }

  function resolveActiveSection(): string {
    const scroller = getScroller();
    if (!scroller) return nav[0]?.id ?? initialSection;
    const anchor = scroller.getBoundingClientRect().top + stickyNavOffset();
    let current = nav[0]?.id ?? initialSection;
    for (const item of nav) {
      const el = document.getElementById(item.target);
      if (!el) continue;
      if (el.getBoundingClientRect().top <= anchor + 24) {
        current = item.id;
      }
    }
    return current;
  }

  useEffect(() => {
    let scroller: HTMLElement | null = null;
    let raf = 0;
    let onScroll: (() => void) | null = null;

    function handleScroll() {
      if (programmaticScrollRef.current) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = resolveActiveSection();
        setActiveSection((prev) => {
          if (prev !== next) syncTabStrip(next);
          return next;
        });
      });
    }

    function bind() {
      const nextScroller = getScroller();
      if (!nextScroller) return false;
      if (nextScroller === scroller) return true;
      if (scroller && onScroll)
        scroller.removeEventListener("scroll", onScroll);
      scroller = nextScroller;
      onScroll = handleScroll;
      scroller.addEventListener("scroll", onScroll, { passive: true });
      handleScroll();
      return true;
    }

    let retryId = 0;
    if (!bind()) {
      retryId = window.setTimeout(() => bind(), 0);
    }
    window.addEventListener("resize", bind);

    return () => {
      window.removeEventListener("resize", bind);
      window.clearTimeout(retryId);
      if (scroller && onScroll)
        scroller.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [nav]);

  function scrollToSection(target: string, section: string) {
    const el = document.getElementById(target);
    if (!el) return;

    const scroller = findScrollParent(el) ?? getScroller();
    if (!scroller) return;

    setActiveSection(section);
    programmaticScrollRef.current = true;
    syncTabStrip(section);

    const offset = stickyNavOffset();
    const top =
      scroller.scrollTop +
      el.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top -
      offset;

    scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });

    window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 800);
  }

  return { activeSection, scrollRef, scrollToSection };
}
