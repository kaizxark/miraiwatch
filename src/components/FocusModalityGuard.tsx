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

    window.addEventListener("pointerdown", handlePointerDown, true);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("change", handleChange, true);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, true);
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("change", handleChange, true);
    };
  }, []);

  return null;
}
