
const EXPO_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EXPO_IN_OUT = 'cubic-bezier(0.87, 0, 0.13, 1)';

/**
 * The footer's MYTHIC THREAD wordmark: the two words part and the round logo settles between them.
 * Shared by the home page and the sketchbook and written pages; each calls it once after its footer is in the DOM.
 * It runs on the Web Animations API, so the pages that use it do not load the animation library.
 */
export function initFooterName(): void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wrap = document.querySelector<HTMLElement>('.footer__markwrap');
  const a = wrap?.querySelector<HTMLElement>('.fm__word--a');
  const b = wrap?.querySelector<HTMLElement>('.fm__word--b');
  const gap = wrap?.querySelector<HTMLElement>('.fm__gap');
  const badge = wrap?.querySelector<HTMLElement>('.fm__badge');
  if (!wrap || !a || !b || !gap || !badge || reduced) return;
  const rises = [a, b].map((w) => w.querySelector<HTMLElement>('.fm__rise')).filter((el): el is HTMLElement => el !== null);

  // start: both words below the line and pressed together, the logo not yet there. Each animation is
  // created paused and held at its first frame (fill "both"), so the start state shows until the footer is reached.
  const squeeze = gap.getBoundingClientRect().width / 2;
  const options = (duration: number, delay: number, easing: string): KeyframeAnimationOptions => ({ duration, delay, easing, fill: 'both' });
  const animations: Animation[] = [
    ...rises.map((el, i) =>
      el.animate([{ transform: 'translateY(115%)' }, { transform: 'translateY(0)' }], options(1100, i * 90, EXPO_OUT)),
    ),
    ...[
      { el: a, from: squeeze },
      { el: b, from: -squeeze },
    ].map(({ el, from }) =>
      el.animate([{ transform: `translateX(${from}px)` }, { transform: 'translateX(0)' }], options(1000, 740, EXPO_IN_OUT)),
    ),
    // the logo turns gently into place as the words open
    badge.animate(
      [
        { opacity: 0, transform: 'scale(0.6) rotate(-40deg)' },
        { opacity: 1, transform: 'scale(1) rotate(0deg)' },
      ],
      options(1300, 1240, EXPO_OUT),
    ),
  ];
  animations.forEach((animation) => animation.pause());

  // it plays as soon as the wordmark's top edge enters the screen. A stricter start never fired on tall
  // windows, where the very bottom of the page cannot scroll the name any higher.
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      animations.forEach((animation) => animation.play());
      observer.disconnect();
    },
    { threshold: 0 },
  );
  observer.observe(wrap);
}
