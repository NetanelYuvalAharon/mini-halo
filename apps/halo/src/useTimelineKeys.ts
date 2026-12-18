import { useEffect, useRef } from "react";

/** Next index for j/k: from "nothing selected" both keys go to the first moment. */
export function stepIndex(current: number, length: number, dir: 1 | -1): number {
  if (length === 0) return -1;
  if (current < 0) return 0;
  return Math.min(length - 1, Math.max(0, current + dir));
}

/** Focus is somewhere that owns these keys itself (typing, a native control, the player). */
function ownsKeys(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.closest("[data-timeline-item]")) return false; // our own list: we handle space there
  return ["INPUT", "SELECT", "TEXTAREA", "VIDEO", "BUTTON", "A"].includes(el.tagName);
}

/**
 * Timeline shortcuts: j = next moment, k = previous, space = play/pause.
 * Ignored while typing or when focus is on another control, so space still presses buttons.
 */
export function useTimelineKeys(opts: { enabled: boolean; count: number; selectedIndex: number; select: (i: number) => void; togglePlay: () => void }) {
  const ref = useRef(opts);
  ref.current = opts;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ref.current.enabled || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || ownsKeys(e.target)) return;
      const { count, selectedIndex, select, togglePlay } = ref.current;
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        const i = stepIndex(selectedIndex, count, e.key === "j" ? 1 : -1);
        if (i >= 0 && i !== selectedIndex) select(i);
      } else if (e.key === " ") {
        // On a focused moment that isn't the current one, space presses it like any button.
        const item = e.target instanceof HTMLElement ? e.target.closest("[data-timeline-item]") : null;
        if (item && item.getAttribute("aria-current") !== "true") return;
        e.preventDefault(); // no page scroll, no re-click of the focused list item
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
