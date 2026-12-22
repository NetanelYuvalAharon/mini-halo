import { useEffect, type RefObject } from "react";

/**
 * Below `lg` the video sticks to the top of the screen. The browser doesn't know it covers
 * what scrolls under it, so focusing a field, `scrollIntoView` or j/k could leave a control
 * hidden behind the video. This sets the page's `scroll-padding-top` to the bottom edge of the
 * pinned element, so every scroll-into-view stops below it. Cleared when it isn't sticky.
 */
export function useStickyClearance(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const style = getComputedStyle(el);
      root.style.scrollPaddingTop =
        style.position === "sticky" ? `${parseFloat(style.top) + el.offsetHeight + 8}px` : "";
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      root.style.scrollPaddingTop = "";
    };
  });
}
