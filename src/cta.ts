/**
 * Button hover, after ronasit.com: colour floods in from the exact point the cursor enters,
 * the label turns to the fill's contrast colour, and the label drifts slightly toward the cursor.
 * Pointer devices only; touch screens and reduced-motion users keep the plain button.
 */
/** Only buttons marked data-flood get the effect. */
const SELECTOR = '[data-flood]';

/** How far the label follows the cursor, as a share of the cursor's offset from the centre. */
const PULL_X = 0.05;
const PULL_Y = 0.12;
/** The pull never exceeds this many pixels, so wide buttons do not swing. */
const PULL_MAX = 6;
const limit = (v: number): number => Math.max(-PULL_MAX, Math.min(PULL_MAX, v));

export function initCtaHover(): void {
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll<HTMLElement>(SELECTOR).forEach((el) => {
    const inner = document.createElement('span');
    inner.className = 'cta__inner';
    inner.append(...Array.from(el.childNodes));
    const fill = document.createElement('span');
    fill.className = 'cta__fill';
    fill.setAttribute('aria-hidden', 'true');
    el.append(fill, inner);
    if (!pointer) return;

    /** Put the fill's centre under the cursor, sized to reach the farthest corner. */
    const place = (e: PointerEvent): void => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const reach = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
      fill.style.setProperty('--x', `${x}px`);
      fill.style.setProperty('--y', `${y}px`);
      fill.style.setProperty('--d', `${Math.ceil(reach * 2) + 2}px`);
    };

    el.addEventListener('pointerenter', (e) => {
      place(e);
      el.classList.add('is-hot');
    });
    el.addEventListener('pointermove', (e) => {
      if (calm) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left - r.width / 2;
      const dy = e.clientY - r.top - r.height / 2;
      inner.style.transform = `translate3d(${limit(dx * PULL_X).toFixed(2)}px, ${limit(dy * PULL_Y).toFixed(2)}px, 0)`;
    });
    el.addEventListener('pointerleave', (e) => {
      place(e);
      el.classList.remove('is-hot');
      inner.style.transform = '';
    });
  });
}
