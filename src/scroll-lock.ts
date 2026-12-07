/**
 * Keeps the page behind an open panel (the cart, the size guide) from scrolling. Smooth scrolling is
 * paused too, since it can move the page even when the wheel is not reaching it.
 *
 * Locks nest: the page unlocks only when every panel that asked for a lock has released it.
 */

interface SmoothScroller {
  stop(): void;
  start(): void;
}

let smooth: SmoothScroller | null = null;
let holders = 0;

/** Lenis, or null when motion is reduced and the page scrolls natively. */
export function useSmoothScroller(scroller: SmoothScroller | null): void {
  smooth = scroller;
}

function apply(): void {
  const locked = holders > 0;
  document.documentElement.classList.toggle('scroll-locked', locked);
  if (locked) smooth?.stop();
  else smooth?.start();
}

/** Lock the page. The returned function releases this lock; calling it twice does nothing extra. */
export function lockPageScroll(): () => void {
  let released = false;
  holders += 1;
  apply();
  return (): void => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    apply();
  };
}
