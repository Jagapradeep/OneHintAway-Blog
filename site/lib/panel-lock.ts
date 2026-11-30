"use client";

import { type RefObject, useEffect } from "react";

// While a header panel (search, account) is open, the page behind it must not scroll: a
// swipe or wheel inside the panel used to move the page, and on phones (where the header
// scrolls away) it carried the panel off the screen with it. The page is locked; the panel
// scrolls on its own if it is taller than what's visible (a small phone, or a phone with
// the keyboard open), so its last button is always reachable.
//
// Locking must never change the layout. Where scrollbars float over the page (phones), hiding
// the page's overflow is safe. Where the scrollbar takes up space (Windows), hiding it widens
// the page, and reserving its space with scrollbar-gutter makes 100vw narrower in Chrome and
// Edge, which the page widths are built on: either way the whole page moves. There the
// scrollbar is left alone and the scrolling itself is stopped instead.

let locks = 0;
let release = () => {};

/** Whether something around the event's target, below the page itself, can scroll that way (0: either way). */
function scrollsInside(target: EventTarget | null, dy: number): boolean {
  for (let e = target instanceof Element ? target : null; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
    if (e.scrollHeight <= e.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowY)) continue;
    if (dy <= 0 && e.scrollTop > 0) return true;
    if (dy >= 0 && e.scrollTop + e.clientHeight < e.scrollHeight - 1) return true;
  }
  return false;
}

function stopScrolling(): () => void {
  let lastY = 0;
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // zooming, or sideways
    if (!scrollsInside(e.target, e.deltaY)) e.preventDefault();
  };
  const onTouchStart = (e: TouchEvent) => {
    lastY = e.touches[0]?.clientY ?? 0;
  };
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length !== 1 || !e.cancelable) return; // pinching
    const dy = lastY - e.touches[0].clientY;
    lastY = e.touches[0].clientY;
    if (!scrollsInside(e.target, dy)) e.preventDefault();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const at = e.target instanceof Element ? e.target : null;
    const typing = at?.closest("input, textarea, select, [contenteditable]");
    const down = e.key === "PageDown" || (!typing && (e.key === "ArrowDown" || e.key === "End"));
    const up = e.key === "PageUp" || (!typing && (e.key === "ArrowUp" || e.key === "Home"));
    const space = e.key === " " && !at?.closest("input, textarea, select, button, a, [contenteditable]");
    if ((down || up || space) && !scrollsInside(at, up ? -1 : 1)) e.preventDefault();
  };
  document.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("touchstart", onTouchStart, { passive: true });
  document.addEventListener("touchmove", onTouchMove, { passive: false });
  document.addEventListener("keydown", onKey);
  return () => {
    document.removeEventListener("wheel", onWheel);
    document.removeEventListener("touchstart", onTouchStart);
    document.removeEventListener("touchmove", onTouchMove);
    document.removeEventListener("keydown", onKey);
  };
}

/** Keeps the page from scrolling until the returned function is called. Used by anything that covers the page. */
export function lockPage(): () => void {
  if (locks++ === 0) {
    const root = document.documentElement;
    if (window.innerWidth - root.clientWidth > 2) release = stopScrolling();
    else {
      const overflow = root.style.overflow;
      root.style.overflow = "hidden";
      release = () => {
        root.style.overflow = overflow;
      };
    }
  }
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--locks === 0) release();
  };
}

export function usePanelLock(open: boolean, panel: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const unlock = lockPage();
    const vv = window.visualViewport;
    // As tall as the space below the panel's top that's visible now (keyboard included).
    // Set as --panel-room on the page root; the panels' CSS reads it.
    const fit = () => {
      const top = panel.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      document.documentElement.style.setProperty("--panel-room", `${Math.max(160, Math.floor(bottom - top - 12))}px`);
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    window.addEventListener("resize", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
      document.documentElement.style.removeProperty("--panel-room");
      unlock();
    };
  }, [open, panel]);
}
