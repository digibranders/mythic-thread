import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ARTWORKS, PRINTABLE, type Artwork } from './art';
import { buildPlate } from './plate';
import { Corridor } from './corridor';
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

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Always begin at the top: the page is a journey with a start. */
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ───────── preloader ───────── */
const preloader = must<HTMLElement>('#preloader');
/** A short, quiet hold so the page never flashes unstyled. */
function hold(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function fontsReady(): Promise<void> {
  const timeout = new Promise<void>((r) => setTimeout(r, 2500));
  const loaded = Promise.all([
    document.fonts.load('500 28px Gambetta'),
    document.fonts.ready,
  ]).then(() => undefined);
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
    void stage.setState(product, motif, animate);
    const piece = product === 'bag' ? 'handbag' : product;
    askPiece.href = whatsappUrl(`Hi Mythic Thread, I'm interested in the ${piece} with the "${motif.title}" sketch.`);
    void drawPieceThumbs(motif);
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

/* ───────── footer name: two words part, a pencil jumps in between (after serious.business) ───────── */
function initFooterName(): void {
  const wrap = document.querySelector<HTMLElement>('.footer__markwrap');
  const a = wrap?.querySelector<HTMLElement>('.fm__word--a');
  const b = wrap?.querySelector<HTMLElement>('.fm__word--b');
  const gap = wrap?.querySelector<HTMLElement>('.fm__gap');
  const pencil = wrap?.querySelector<SVGElement>('.fm__pencil');
  if (!wrap || !a || !b || !gap || !pencil || reduced) return;
  const rises = [a, b].map((w) => w.querySelector<HTMLElement>('.fm__rise')).filter((el): el is HTMLElement => el !== null);

  // start: both words below the line and pressed together, the pencil waiting under the floor
  const squeeze = gap.getBoundingClientRect().width / 2;
  gsap.set(rises, { yPercent: 115 });
  gsap.set(a, { x: squeeze });
  gsap.set(b, { x: -squeeze });
  gsap.set(pencil, { yPercent: 150, rotation: 0 });

  const tl = gsap.timeline({ paused: true });
  tl.to(rises, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09 })
    .to([a, b], { x: 0, duration: 1, ease: 'expo.inOut' }, '-=0.45')
    // the pencil leaps up into the opening gap, tilting as it goes, and overshoots a little
    .to(pencil, { yPercent: -12, rotation: 20, duration: 0.8, ease: 'expo.out' }, '<0.12')
    .to(pencil, { yPercent: 0, rotation: 16, duration: 0.4, ease: 'power2.inOut' })
    // it lands on its tip with a small squash, then springs back
    .to(pencil, { scaleY: 0.86, duration: 0.12, ease: 'power2.in' })
    .to(pencil, { scaleY: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' });

  ScrollTrigger.create({ trigger: wrap, start: 'top 94%', once: true, onEnter: () => tl.play() });
}

/* ───────── contact links ───────── */
function wireWhatsApp(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-wa]').forEach((a) => {
    a.href = whatsappUrl('Hi Mythic Thread, I found you on your website and would like to know more.');
  });
}

/* ───────── page ───────── */
async function boot(): Promise<void> {
  const [plates] = await Promise.all([
    fontsReady().then(() => Promise.all(ARTWORKS.map((m) => buildPlate(m)))),
    hold(reduced ? 0 : 900),
  ]);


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
    burgerLabel.textContent = open ? (burgerLabel.dataset.close ?? 'Close') : (burgerLabel.dataset.open ?? 'Menu');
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
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) setMenu(false);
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
  try {
    corridor = new Corridor({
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

  // journey progress drives the corridor, hero and caption
  const floatCta = must<HTMLElement>('#floatCta');

  ScrollTrigger.create({
    trigger: '#journey',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      const p = self.progress;
      corridor?.setProgress(p);
      caption.style.opacity = String(1 - clamp((p - 0.97) / 0.03));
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
    gsap.utils.toArray<HTMLElement>('.shop__fig .ph').forEach((el) => {
      gsap.from(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 88%' } });
      gsap.from(el.querySelector('img'), { scale: 1.18, duration: 1.9, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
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
  const final = heroArt?.querySelector<HTMLImageElement>('.art__final');
  const canvas = heroArt?.querySelector<HTMLCanvasElement>('.art__draw');
  const pen = heroArt?.querySelector<HTMLElement>('.pen');
  const canDraw = !reduced && first && heroArt && final && canvas && pen;
  // hide the finished scan before the curtain lifts, so the page opens on blank paper
  if (canDraw) heroArt.classList.add('is-drawing');
  const startDrawing = (): void => {
    if (!canDraw) return;
    drawLive(first, '/art/ganesha-strokes.json', { final, canvas, pen }, 9).catch((err: unknown) => {
      console.error('Live drawing unavailable, showing the finished sketch', err);
      gsap.set(final, { opacity: 1 });
    });
  };

  // lift the curtain, then play the hero entrance
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro
    .to(preloader, { yPercent: -100, duration: reduced ? 0.01 : 1.1, ease: 'expo.inOut' })
    .set(preloader, { display: 'none' })
    .from('.hero__title .line > span', { yPercent: 110, duration: 1.3, stagger: 0.12 }, reduced ? 0 : '-=0.5')
    .fromTo(
      '.hero__eyebrow, .hero__sub, .hero__actions .btn',
      { y: 22, opacity: 0 },
      // explicit end state: the buttons have a CSS transform transition that would corrupt a plain .from();
      // clearing the inline transform afterwards also lets their CSS hover lift work
      { y: 0, opacity: 1, duration: 1, stagger: 0.08, clearProps: 'transform,opacity' },
      '-=1',
    )
    .from('.art--b, .art--c', { clipPath: 'inset(0 0 100% 0)', duration: 1.5, stagger: 0.14, ease: 'expo.inOut' }, '-=1.2')
    .from('.art--b img, .art--c img', { scale: 1.18, duration: 1.8, stagger: 0.14 }, '<')
    .add(() => startDrawing(), '-=1.1')
    .from('.nav', { y: -60, opacity: 0, duration: 1 }, '-=1.6');

  // the hung drawings drift at slightly different speeds as the page scrolls away
  if (!reduced) {
    const drift: ReadonlyArray<readonly [string, number]> = [
      ['.art--a', -7],
      ['.art--b', 9],
      ['.art--c', -12],
    ];
    drift.forEach(([sel, y]) => {
      gsap.to(sel, {
        yPercent: y,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    });
  }
}

boot().catch((err: unknown) => {
  console.error(err);
  must<HTMLElement>('#preloader').style.display = 'none';
});
