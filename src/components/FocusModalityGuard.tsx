"use client";

import { useEffect } from "react";

export default function FocusModalityGuard() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.focusMode = "pointer";

    const handlePointerDown = (e: Event) => {
      root.dataset.focusMode = "pointer";

      const active = document.activeElement;
      if (
        active &&
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT")
      ) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          target !== active &&
          !target.closest("input, textarea, select, label")
        ) {
          active.blur();
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((navigator as { standalone?: boolean }).standalone);
      if (
        isStandalone &&
        (e.ctrlKey || e.metaKey) &&
        ["+", "=", "-", "_", "0"].includes(e.key)
      ) {
        e.preventDefault();
        return;
      }

      if (e.key === "Tab") {
        root.dataset.focusMode = "keyboard";
      } else if (e.key === "Escape") {
        const active = document.activeElement;
        if (active && active instanceof HTMLElement) {
          active.blur();
        }
      }
    };

    const handleChange = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLSelectElement) {
        target.blur();
      }
    };

    const preventMultiTouch = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest('input, textarea, [contenteditable="true"]')
      ) {
        return;
      }
      e.preventDefault();
    };

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("change", handleChange, true);
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("touchstart", preventMultiTouch, {
      passive: false,
      capture: true,
    });
    document.addEventListener("touchmove", preventMultiTouch, {
      passive: false,
      capture: true,
    });
    document.addEventListener("gesturestart", preventGesture, { passive: false });
    document.addEventListener("gesturechange", preventGesture, { passive: false });
    document.addEventListener("gestureend", preventGesture, { passive: false });
    window.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("change", handleChange, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("touchstart", preventMultiTouch, true);
      document.removeEventListener("touchmove", preventMultiTouch, true);
      document.removeEventListener("gesturestart", preventGesture);
      document.removeEventListener("gesturechange", preventGesture);
      document.removeEventListener("gestureend", preventGesture);
      window.removeEventListener("wheel", handleWheel);
    };
  }, []);

  return null;
}
