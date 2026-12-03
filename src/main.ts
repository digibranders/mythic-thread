import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ARTWORKS, PRINTABLE, printLayer, type Artwork } from './art';
import { buildPlate } from './plate';
import type { Corridor } from './corridor';
import { drawLive } from './draw';
import { initCtaHover } from './cta';
import { whatsappUrl } from './contact';
import { drawMockup, WearStage, type Product } from './mockup';

gsap.registerPlugin(ScrollTrigger);

function must<T extends Element>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing required element: ${selector}`);
  return el;
}

/** Share of the sketchbook's scroll the camera needs to reach the last plate; the rest is a hold. */
const ARRIVE_AT = 0.93;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Always begin at the top: the page is a journey with a start. */
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ───────── preloader ───────── */
const preloader = must<HTMLElement>('#preloader');
/**
 * The loader: the badge eases in, a fine ochre thread draws a ring around it and a counter runs to 100.
 * About a second, never longer than the page needs. It resolves when the thread is closed.
 */
function runLoader(): Promise<void> {
  const badge = preloader.querySelector<HTMLElement>('.preloader__badge');
  const thread = preloader.querySelector<SVGCircleElement>('.preloader__thread');
  const count = preloader.querySelector<HTMLElement>('.preloader__count');
  if (reduced || !badge || !thread || !count) {
    gsap.set(badge, { opacity: 1 });
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const state = { v: 0 };
    gsap
      .timeline({ onComplete: resolve })
      .to(badge, { opacity: 1, duration: 0.55, ease: 'power2.out' }, 0)
      .fromTo(badge, { scale: 0.93 }, { scale: 1, duration: 0.9, ease: 'expo.out' }, 0)
      .to(
        state,
        {
          v: 1,
          duration: 0.72,
          ease: 'power2.inOut',
          onUpdate: () => {
            thread.style.strokeDashoffset = String(1 - state.v);
            count.textContent = String(Math.round(state.v * 100)).padStart(3, '0');
          },
        },
        0.06,
      );
  });
}

async function fontsReady(): Promise<void> {
  const timeout = new Promise<void>((r) => setTimeout(r, 1800));
  // the font stylesheets load without blocking the page; wait for them here, then for the faces themselves
  const sheets = Array.from(document.querySelectorAll<HTMLLinkElement>('link[data-font]')).map((link) =>
    link.sheet ? Promise.resolve() : new Promise<void>((resolve) => link.addEventListener('load', () => resolve(), { once: true })),
  );
  const loaded = Promise.all(sheets)
    .then(() => Promise.all([document.fonts.load('500 28px Gambetta'), document.fonts.ready]))
    .then(() => undefined);
  await Promise.race([loaded, timeout]);
}

/* ───────── piece cards: each shows the chosen sketch on that piece ───────── */
let thumbRun = 0;
async function drawPieceThumbs(motif: Artwork): Promise<void> {
  const run = ++thumbRun;
  const cards = document.querySelectorAll<HTMLCanvasElement>('canvas[data-thumb]');
  for (const card of cards) {
    const product: Product = card.dataset.thumb === 'hoodie' ? 'hoodie' : card.dataset.thumb === 'bag' ? 'bag' : 'tee';
    await drawMockup(card, product, motif, card.width);
    if (run !== thumbRun) return;
    // let the browser breathe between draws
    await new Promise<void>((r) => setTimeout(r, 0));
  }
}

/* ───────── wear-it configurator ───────── */
function initConfigurator(stage: WearStage, plates: readonly HTMLCanvasElement[]): void {
  const thumbBox = must<HTMLElement>('#thumbs');
  const sketchName = must<HTMLElement>('#sketchName');
  const askPiece = must<HTMLAnchorElement>('#askPiece');

  let product: Product = 'tee';
  let motifIdx = 0;

  const apply = (animate = true): void => {
    const motif = PRINTABLE[motifIdx] ?? (PRINTABLE[0] as (typeof PRINTABLE)[number]);
    sketchName.textContent = motif.title;
    // the big preview first; the three piece cards follow once it is on screen, so the click feels instant
    void stage.setState(product, motif, animate).then(() => drawPieceThumbs(motif));
    const piece = product === 'bag' ? 'handbag' : product;
    askPiece.href = whatsappUrl(`Hi Mythic Thread, I'm interested in the ${piece} with the "${motif.title}" sketch.`);
  };

  const radio = (group: Element, pick: (btn: HTMLElement) => boolean): void => {
    group.querySelectorAll<HTMLElement>('[role="radio"]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(pick(btn)));
    });
  };

  document.querySelectorAll<HTMLButtonElement>('[data-product]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.product;
      product = p === 'hoodie' || p === 'bag' ? p : 'tee';
      radio(btn.parentElement as Element, (b) => b === btn);
      apply();
    });
  });

  PRINTABLE.forEach((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thumb';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(i === motifIdx));
    b.setAttribute('aria-label', m.title);
    b.dataset.hover = '';
    const c = document.createElement('canvas');
    c.width = 108;
    c.height = 144;
    const ctx = c.getContext('2d');
    const src = plates[ARTWORKS.indexOf(m)];
    if (ctx && src) ctx.drawImage(src, 0, 0, c.width, c.height);
    b.append(c);
    b.addEventListener('click', () => {
      motifIdx = i;
      radio(thumbBox, (x) => x === b);
      apply();
    });
    thumbBox.append(b);
  });

  apply(false);
}

/* ───────── footer name: two words part and the round logo settles between them ───────── */
function initFooterName(): void {
  const wrap = document.querySelector<HTMLElement>('.footer__markwrap');
  const a = wrap?.querySelector<HTMLElement>('.fm__word--a');
  const b = wrap?.querySelector<HTMLElement>('.fm__word--b');
  const gap = wrap?.querySelector<HTMLElement>('.fm__gap');
  const badge = wrap?.querySelector<HTMLElement>('.fm__badge');
  if (!wrap || !a || !b || !gap || !badge || reduced) return;
  const rises = [a, b].map((w) => w.querySelector<HTMLElement>('.fm__rise')).filter((el): el is HTMLElement => el !== null);

  // start: both words below the line and pressed together, the logo not yet there
  const squeeze = gap.getBoundingClientRect().width / 2;
  gsap.set(rises, { yPercent: 115 });
  gsap.set(a, { x: squeeze });
  gsap.set(b, { x: -squeeze });
  gsap.set(badge, { opacity: 0, scale: 0.6, rotation: -40 });

  const tl = gsap.timeline({ paused: true });
  tl.to(rises, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09 })
    .to([a, b], { x: 0, duration: 1, ease: 'expo.inOut' }, '-=0.45')
    // the logo turns gently into place as the words open
    .to(badge, { opacity: 1, scale: 1, rotation: 0, duration: 1.3, ease: 'expo.out' }, '-=0.5');

  // it plays as soon as the wordmark's top edge enters the screen. A stricter start never fired on tall
  // windows, where the very bottom of the page cannot scroll the name any higher.
  ScrollTrigger.create({ trigger: wrap, start: 'top bottom', once: true, onEnter: () => tl.play() });
}

/* ───────── contact links ───────── */
function wireWhatsApp(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-wa]').forEach((a) => {
    a.href = whatsappUrl('Hi Mythic Thread, I found you on your website and would like to know more.');
  });
}

/* ───────── page ───────── */
async function boot(): Promise<void> {
  // The curtain waits only for the fonts and a short hold. The nine sketch images (about 2.5MB) are
  // needed far below the fold, so they load in the background and the 3D parts start once they are in.
  const fonts = fontsReady();
  const platesReady = fonts.then(() => Promise.all(ARTWORKS.map((m) => buildPlate(m))));
  await Promise.all([fonts, runLoader()]);


  wireWhatsApp();
  initCtaHover();
  initFooterName();

  // smooth scroll
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // full-screen menu. Registered before the anchor handler so it closes first.
  const burger = must<HTMLButtonElement>('#burger');
  const menu = must<HTMLElement>('#menu');
  const burgerLabel = must<HTMLElement>('.nav__menu-label');
  const setMenu = (open: boolean): void => {
    document.documentElement.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    // the label crossfades instead of snapping
    burgerLabel.classList.add('is-swapping');
    window.setTimeout(() => {
      burgerLabel.textContent = open ? (burgerLabel.dataset.close ?? 'Close') : (burgerLabel.dataset.open ?? 'Menu');
      burgerLabel.classList.remove('is-swapping');
    }, 170);
    if (open) lenis?.stop();
    else lenis?.start();
    document.body.style.overflow = open && !lenis ? 'hidden' : '';
  };
  const isOpen = (): boolean => document.documentElement.classList.contains('menu-open');

  // with a mouse the menu opens on hover. A short pause of intent keeps a stray sweep across the
  // bar from opening it, and a click just after a hover-open is ignored so it does not snap shut.
  const HOVER_INTENT_MS = 140;
  const CLICK_GRACE_MS = 700;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let hoverTimer = 0;
  let hoverOpenedAt = -Infinity;
  if (canHover) {
    burger.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || isOpen()) return;
      hoverTimer = window.setTimeout(() => {
        hoverOpenedAt = performance.now();
        setMenu(true);
      }, HOVER_INTENT_MS);
    });
    burger.addEventListener('pointerleave', () => window.clearTimeout(hoverTimer));
  }
  burger.addEventListener('click', () => {
    window.clearTimeout(hoverTimer);
    if (performance.now() - hoverOpenedAt < CLICK_GRACE_MS) return;
    setMenu(!isOpen());
  });
  // links that point at a section are handled below (the page jumps while the menu still covers it);
  // anything else, like WhatsApp, just closes the menu
  menu.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('a');
    if (link && !(link.getAttribute('href') ?? '').startsWith('#')) setMenu(false);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.documentElement.classList.contains('menu-open')) {
      setMenu(false);
      burger.focus();
    }
  });
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id && id.length > 1 ? document.querySelector(id) : null;
      if (!target) return;
      e.preventDefault();
      if (a.closest('#menu')) {
        // from the menu: jump while the menu still covers the page, then let it fade away onto the section.
        // Nobody sees the page rush past, and the section's reveals play as the menu clears.
        if (lenis) lenis.scrollTo(target as HTMLElement, { offset: 0, immediate: true, force: true });
        else (target as HTMLElement).scrollIntoView();
        ScrollTrigger.update();
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => setMenu(false)));
        return;
      }
      if (lenis) lenis.scrollTo(target as HTMLElement, { offset: 0, duration: 1.6 });
      else (target as HTMLElement).scrollIntoView();
    });
  });

  // 3D scenes (graceful if WebGL is unavailable)
  const caption = must<HTMLElement>('#caption');
  const capNum = must<HTMLElement>('#capNum');
  const capTitle = must<HTMLElement>('#capTitle');
  const capLine = must<HTMLElement>('#capLine');
  must<HTMLElement>('#capTotal').textContent = String(ARTWORKS.length).padStart(2, '0');

  let corridor: Corridor | null = null;
  const initScenes = async (plates: readonly HTMLCanvasElement[]): Promise<void> => {
    try {
      // three.js is the biggest part of the bundle: it loads only now, after the page is up and the curtain has gone
      const { Corridor: CorridorScene } = await import('./corridor');
      corridor = new CorridorScene({
        canvas: must<HTMLCanvasElement>('#corridor'),
        plates,
        onActive: (i) => {
          const m = ARTWORKS[i];
          if (!m) return;
          gsap.to(caption.querySelectorAll('.caption__title, .caption__line, .caption__num'), {
            y: 14,
            opacity: 0,
            duration: 0.18,
            overwrite: true,
            onComplete: () => {
              capNum.textContent = String(i + 1).padStart(2, '0');
              capTitle.textContent = m.title;
              capLine.textContent = m.line;
              gsap.to(caption.querySelectorAll('.caption__title, .caption__line, .caption__num'), {
                y: 0,
                opacity: 1,
                duration: 0.6,
                ease: 'expo.out',
                stagger: 0.06,
                overwrite: true,
              });
            },
          });
        },
      });
    } catch (err) {
      console.error('WebGL scene unavailable, showing static fallback', err);
      const strip = document.createElement('div');
      strip.className = 'fallback';
      plates.forEach((p) => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 341;
        c.getContext('2d')?.drawImage(p, 0, 0, c.width, c.height);
        strip.append(c);
      });
      must<HTMLElement>('.journey__stick').append(strip);
    }

    initConfigurator(new WearStage(must<HTMLCanvasElement>('#shirtCanvas')), plates);
    // lift the ink from every sketch while the browser is idle, so the first click on each one is quick
    void (async (): Promise<void> => {
      for (const art of PRINTABLE) {
        await new Promise<void>((resolve) => {
          // Safari has no requestIdleCallback
          const idle: ((cb: () => void, o?: { timeout: number }) => number) | undefined = window.requestIdleCallback?.bind(window);
          if (idle) idle(() => resolve(), { timeout: 1500 });
          else window.setTimeout(resolve, 120);
        });
        await printLayer(art, { ink: 'dark', accent: '#e2a82a' }).catch(() => undefined);
      }
    })();
    // the visitor may already be scrolling: bring the new scene up to the current scroll position
    corridor?.setProgress(journey.progress / ARRIVE_AT);
    corridor?.setRunning(journey.isActive);
  };

  // journey progress drives the corridor, hero and caption
  const floatCta = must<HTMLElement>('#floatCta');

  const journey = ScrollTrigger.create({
    trigger: '#journey',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      const p = self.progress;
      // the camera arrives at the last plate before the scroll runs out, then the section stays
      // pinned while it rests there: the final stretch of scrolling is a pause, not more drift
      corridor?.setProgress(p / ARRIVE_AT);
    },
    onToggle: (self) => corridor?.setRunning(self.isActive),
  });

  // floating pill: appears after the hero, hides while the Facebook section is in view
  let pastHero = false;
  let inRead = false;
  const syncCta = (): void => {
    floatCta.classList.toggle('is-on', pastHero && !inRead);
  };
  ScrollTrigger.create({
    trigger: '#journey',
    start: 'top+=60% top',
    onToggle: (self) => {
      pastHero = self.isActive || window.scrollY > window.innerHeight;
      syncCta();
    },
  });
  ScrollTrigger.create({
    trigger: '.footer',
    start: 'top 92%',
    end: 'bottom top',
    onToggle: (self) => {
      inRead = self.isActive;
      syncCta();
    },
  });

  // nav hides on the way down, returns on the way up
  const nav = must<HTMLElement>('#nav');
  // the bar takes the colour of whatever it sits over, and marks where you are
  const spyLinks = document.querySelectorAll<HTMLAnchorElement>('.menu__list a[data-spy]');
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((section) => {
    const enter = (): void => {
      nav.dataset.theme = section.dataset.nav ?? 'dark';
      spyLinks.forEach((l) => l.setAttribute('aria-current', String(l.dataset.spy === section.id)));
    };
    ScrollTrigger.create({
      trigger: section,
      start: 'top 64px',
      end: 'bottom 64px',
      onEnter: enter,
      onEnterBack: enter,
    });
  });

  // manifesto: words light up with the scroll
  const manifesto = must<HTMLElement>('.manifesto__text');
  const words = (manifesto.textContent ?? '').trim().split(/\s+/);
  manifesto.setAttribute('aria-label', words.join(' '));
  manifesto.innerHTML = words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
  gsap.to(manifesto.querySelectorAll('.w'), {
    opacity: 1,
    ease: 'none',
    stagger: 0.12,
    scrollTrigger: { trigger: manifesto, start: 'top 82%', end: 'bottom 52%', scrub: true },
  });

  // a few considered reveals
  if (!reduced) {
    gsap.from('.steps li', {
      y: 40,
      opacity: 0,
      duration: 0.9,
      ease: 'expo.out',
      stagger: 0.12,
      scrollTrigger: { trigger: '.steps', start: 'top 85%' },
    });
    // images are uncovered as they arrive, headings rise: one language for every section
    // phones get a plain rise and fade, which the compositor handles on its own; the uncovering clip and the
    // zoom repaint a large image on every frame and, with the img's own CSS transition, fought each other
    const phoneScreen = window.matchMedia('(max-width: 999px)').matches;
    gsap.utils.toArray<HTMLElement>('.shop__fig .ph').forEach((el) => {
      const trigger = { trigger: el, start: 'top 92%' };
      if (phoneScreen) {
        gsap.from(el, { y: 32, opacity: 0, duration: 0.9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: trigger });
        return;
      }
      const img = el.querySelector<HTMLElement>('img');
      gsap.from(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath', scrollTrigger: trigger });
      if (img) {
        gsap.from(img, {
          scale: 1.18,
          duration: 1.9,
          ease: 'expo.out',
          scrollTrigger: trigger,
          // the CSS hover transition must not run against the tween
          onStart: () => {
            img.style.transition = 'none';
          },
          onComplete: () => {
            gsap.set(img, { clearProps: 'transform' });
            img.style.transition = '';
          },
        });
      }
    });
    gsap.utils.toArray<HTMLElement>('.wear__title, .shop__title, .maker__title').forEach((el) => {
      gsap.from(el, { y: 36, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
    });
    gsap.from('.maker__art', {
      rotate: -3,
      y: 50,
      opacity: 0,
      duration: 1.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.maker__art', start: 'top 85%' },
    });
  }

  // the first drawing in the hero is drawn live; everyone else sees it finished
  const heroArt = document.querySelector<HTMLElement>('.art--a');
  const first = ARTWORKS.find((a) => a.id === 'ganesha');
  const final = heroArt?.querySelector<HTMLCanvasElement>('.art__final');
  const canvas = heroArt?.querySelector<HTMLCanvasElement>('.art__draw');
  const pen = heroArt?.querySelector<HTMLElement>('.pen');
  const canDraw = !reduced && first && heroArt && final && canvas && pen;
  // the finished drawing is the ink alone (no scan, no paper), so it sits straight on the hero ground
  if (first && final) {
    printLayer(first, { ink: 'dark', accent: '#e2a82a' })
      .then((layer) => {
        final.width = layer.width;
        final.height = layer.height;
        final.getContext('2d')?.drawImage(layer, 0, 0);
      })
      .catch((err: unknown) => console.error('Could not prepare the hero drawing', err));
  }
  // hide the finished drawing before the curtain lifts, so the page opens on blank paper
  if (canDraw) heroArt.classList.add('is-drawing');
  const startDrawing = (): void => {
    if (!canDraw) return;
    const caption = heroArt.querySelector<HTMLElement>('figcaption');
    const showCaption = (): void => {
      if (caption) gsap.fromTo(caption, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out', clearProps: 'transform' });
    };
    drawLive(first, '/art/ganesha-strokes.json', { final, canvas, pen }, 9)
      .catch((err: unknown) => {
        console.error('Live drawing unavailable, showing the finished sketch', err);
        gsap.set(final, { opacity: 1 });
      })
      .finally(showCaption);
  };

  // lift the curtain, then play the hero entrance
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  performance.mark('curtain-start');
  // the heavy 3D setup waits until the curtain is fully gone, so it cannot stall the animation
  let curtainDone: () => void = () => undefined;
  const curtainGone = new Promise<void>((resolve) => {
    curtainDone = resolve;
  });
  intro
    .to(preloader, { yPercent: -100, duration: reduced ? 0.01 : 0.8, ease: 'expo.inOut' })
    .set(preloader, { display: 'none' })
    .call(() => {
      performance.mark('curtain-gone');
      curtainDone();
    })
    .from('.hero__title .line > span', { yPercent: 110, duration: 1.3, stagger: 0.12 }, reduced ? 0 : '-=0.5')
    .fromTo(
      '.hero__actions .btn',
      { y: 22, opacity: 0 },
      // explicit end state: the buttons have a CSS transform transition that would corrupt a plain .from();
      // clearing the inline transform afterwards also lets their CSS hover lift work
      { y: 0, opacity: 1, duration: 1, stagger: 0.08, clearProps: 'transform,opacity' },
      '-=1',
    )
    .from('.hero__hang', { opacity: 0, duration: 1.4, ease: 'power2.out' }, '-=1.2')
    .add(() => startDrawing(), '-=1.1')
    .from('.nav', { y: -60, opacity: 0, duration: 1 }, '-=1.6');

  // the drawing drifts a little as the page scrolls away
  if (!reduced) {
    gsap.to('.art--a', {
      yPercent: -6,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  }

  // once the sketches are in (and the curtain has had a moment), build the 3D sketchbook and the picker
  void Promise.all([platesReady, curtainGone])
    .then(([plates]) => {
      // a beat after the curtain: let the hero's first frames paint before the heavy work
      window.setTimeout(() => {
        void initScenes(plates).then(() => performance.mark('scenes-ready'));
      }, reduced ? 0 : 250);
    })
    .catch((err: unknown) => console.error('Sketches failed to load', err));
}

boot().catch((err: unknown) => {
  console.error(err);
  must<HTMLElement>('#preloader').style.display = 'none';
});
