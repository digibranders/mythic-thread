import gsap from 'gsap';
import type { Artwork } from './art';

/** How long each sketch rests in the middle before the row moves on. */
const DWELL_MS = 3200;
/** Size of the sketches beside the middle one, relative to it. */
const SIDE_SCALE = 0.84;
/** Space between sketches, in px. */
const GAP = 16;
/** A drag shorter than this counts as a click. */
const CLICK_SLOP = 6;

/**
 * The hero carousel: an endless row of sketches that runs off both edges of the screen, the middle one
 * largest. Drag or swipe it, click a side sketch to bring it forward, or use the arrow keys. It also
 * moves on by itself, and stops while the visitor is on it or has asked for less motion.
 *
 * Positions are plain transforms computed from one number, `offset` (in slides), so nothing runs
 * unless the row is actually moving.
 */
export function initCarousel(root: HTMLElement, track: HTMLElement, arts: readonly Artwork[], reduced: boolean): void {
  const count = arts.length;
  if (count === 0) return;

  const slides = arts.map((art, i) => {
    const li = document.createElement('li');
    li.className = 'carousel__slide';
    li.setAttribute('aria-roledescription', 'slide');
    li.setAttribute('aria-label', `${i + 1} of ${count}: ${art.title}`);
    const img = document.createElement('img');
    img.src = art.src;
    img.alt = art.title;
    img.draggable = false;
    img.decoding = 'async';
    // the middle sketch and two either side are on screen at the start
    img.loading = Math.min(i, count - i) <= 2 ? 'eager' : 'lazy';
    li.append(img);
    track.append(li);
    return li;
  });

  const state = { offset: 0 };
  let width = 0;

  /** Signed distance from the middle, wrapped so the row has no ends. */
  const distance = (i: number): number => {
    const d = (((i - state.offset) % count) + count) % count;
    return d > count / 2 ? d - count : d;
  };

  const render = (): void => {
    const first = (width * (1 + SIDE_SCALE)) / 2 + GAP;
    const further = width * SIDE_SCALE + GAP;
    slides.forEach((slide, i) => {
      const d = distance(i);
      const a = Math.abs(d);
      const x = Math.sign(d) * (a <= 1 ? a * first : first + (a - 1) * further);
      const scale = 1 - (1 - SIDE_SCALE) * Math.min(1, a);
      slide.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), 0, 0) scale(${scale.toFixed(3)})`;
      slide.classList.toggle('is-active', a < 0.5);
    });
  };

  const measure = (): void => {
    width = slides[0]?.offsetWidth ?? 0;
    render();
  };

  const go = (target: number, seconds = 0.8): void => {
    gsap.killTweensOf(state);
    if (reduced) {
      state.offset = target;
      render();
      return;
    }
    gsap.to(state, { offset: target, duration: seconds, ease: 'power3.out', onUpdate: render });
  };
  const step = (by: number): void => go(Math.round(state.offset) + by);

  // auto-advance
  let timer = 0;
  let visible = true;
  let held = false;
  const stop = (): void => {
    window.clearInterval(timer);
    timer = 0;
  };
  const start = (): void => {
    stop();
    if (!reduced && visible && !held && !document.hidden) timer = window.setInterval(() => step(1), DWELL_MS);
  };
  const hold = (on: boolean): void => {
    held = on;
    start();
  };

  // drag and swipe (vertical swipes still scroll the page: see touch-action in the styles)
  let startX = 0;
  let startOffset = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0;
  let dragging = false;
  let moved = false;
  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    startX = lastX = e.clientX;
    lastTime = performance.now();
    velocity = 0;
    gsap.killTweensOf(state);
    startOffset = state.offset;
    hold(true);
  });
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > CLICK_SLOP) {
      moved = true;
      track.setPointerCapture(e.pointerId);
      track.classList.add('is-dragging');
    }
    if (!moved) return;
    const now = performance.now();
    velocity = (e.clientX - lastX) / Math.max(1, now - lastTime);
    lastX = e.clientX;
    lastTime = now;
    state.offset = startOffset - dx / (width * SIDE_SCALE + GAP);
    render();
  });
  const release = (): void => {
    if (!dragging) return;
    dragging = false;
    track.classList.remove('is-dragging');
    // a quick flick carries on a little further before settling on a sketch
    if (moved) go(Math.round(state.offset - velocity * 0.9));
    hold(false);
  };
  track.addEventListener('pointerup', release);
  track.addEventListener('pointercancel', release);
  slides.forEach((slide, i) => {
    slide.addEventListener('click', () => {
      if (!moved) go(state.offset + distance(i));
    });
  });

  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else return;
    e.preventDefault();
  });

  root.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') hold(true);
  });
  root.addEventListener('pointerleave', () => {
    if (!dragging) hold(false);
  });
  root.addEventListener('focusin', () => hold(true));
  root.addEventListener('focusout', () => hold(false));
  document.addEventListener('visibilitychange', start);
  new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    start();
  }).observe(root);
  new ResizeObserver(measure).observe(track);

  measure();
  start();
}
