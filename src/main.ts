import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ARTWORKS, PRINTABLE, printLayer, type Artwork } from './art';
import { buildPlate } from './plate';
import { Corridor } from './corridor';
import { ShirtStage } from './stage';
import { drawLive } from './draw';
import { CLOTH, drawGarment, GARMENT_SIZE, type Fit, type GarmentState, type Product } from './garment';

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
const thumbScratch = document.createElement('canvas');
let thumbRun = 0;
async function drawPieceThumbs(motif: Artwork, fit: Fit): Promise<void> {
  const run = ++thumbRun;
  const cards = document.querySelectorAll<HTMLCanvasElement>('canvas[data-thumb]');
  for (const card of cards) {
    const product: Product = card.dataset.thumb === 'hoodie' ? 'hoodie' : card.dataset.thumb === 'bag' ? 'bag' : 'tee';
    const cloth = CLOTH[product];
    const art = await printLayer(motif, { ink: cloth.print, accent: cloth.accent });
    if (run !== thumbRun) return;
    drawGarment(thumbScratch, { product, fit, swatch: cloth }, art);
    const ctx = card.getContext('2d');
    if (!ctx) continue;
    ctx.clearRect(0, 0, card.width, card.height);
    ctx.drawImage(thumbScratch, 0, 0, GARMENT_SIZE, GARMENT_SIZE, 0, 0, card.width, card.height);
    // let the browser breathe between the heavy draws
    await new Promise<void>((r) => setTimeout(r, 0));
  }
}

/* ───────── wear-it configurator ───────── */
function initConfigurator(stage: ShirtStage, plates: readonly HTMLCanvasElement[]): void {
  const thumbBox = must<HTMLElement>('#thumbs');
  const sketchName = must<HTMLElement>('#sketchName');
  const cutCtl = must<HTMLElement>('#cutCtl');

  let product: Product = 'tee';
  let fit: Fit = 'men';
  let motifIdx = 0;

  const state = (): GarmentState => ({
    product,
    fit,
    swatch: CLOTH[product],
  });

  const apply = (animate = true): void => {
    const s = state();
    const motif = PRINTABLE[motifIdx] ?? (PRINTABLE[0] as (typeof PRINTABLE)[number]);
    const plate = plates[ARTWORKS.indexOf(motif)] ?? (plates[0] as HTMLCanvasElement);
    sketchName.textContent = motif.title;
    void stage.setState(s, motif, plate, animate);
    void drawPieceThumbs(motif, fit);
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
      cutCtl.hidden = product === 'bag';
      radio(btn.parentElement as Element, (b) => b === btn);
      apply();
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-fit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.fit;
      fit = v === 'women' || v === 'kids' ? v : 'men';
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

/* ───────── page ───────── */
async function boot(): Promise<void> {
  const [plates] = await Promise.all([
    fontsReady().then(() => Promise.all(ARTWORKS.map((m) => buildPlate(m)))),
    hold(reduced ? 0 : 900),
  ]);


  // smooth scroll
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // full-screen menu (small screens). Registered before the anchor handler so it closes first.
  const burger = must<HTMLButtonElement>('#burger');
  const menu = must<HTMLElement>('#menu');
  const burgerLabel = must<HTMLElement>('.nav__burger-label');
  const menuImg = must<HTMLImageElement>('#menuImg');
  const setMenu = (open: boolean): void => {
    document.documentElement.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    burgerLabel.textContent = open ? (burgerLabel.dataset.close ?? 'Close') : (burgerLabel.dataset.open ?? 'Menu');
    if (open) lenis?.stop();
    else lenis?.start();
    document.body.style.overflow = open && !lenis ? 'hidden' : '';
  };
  burger.addEventListener('click', () => setMenu(!document.documentElement.classList.contains('menu-open')));
  menu.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) setMenu(false);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.documentElement.classList.contains('menu-open')) {
      setMenu(false);
      burger.focus();
    }
  });
  menu.querySelectorAll<HTMLAnchorElement>('a[data-img]').forEach((a) => {
    const swap = (): void => {
      const next = a.dataset.img;
      if (!next || menuImg.getAttribute('src') === next) return;
      menuImg.classList.add('is-swapping');
      window.setTimeout(() => {
        menuImg.src = next;
        menuImg.classList.remove('is-swapping');
      }, 180);
    };
    a.addEventListener('pointerenter', swap);
    a.addEventListener('focus', swap);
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
  let stage: ShirtStage | null = null;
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
    stage = new ShirtStage(must<HTMLCanvasElement>('#shirtCanvas'), must<HTMLElement>('#stage'));
    initConfigurator(stage, plates);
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

  if (stage) {
    const s = stage;
    ScrollTrigger.create({
      trigger: '#wear',
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => s.setRunning(self.isActive),
    });
  }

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
    trigger: '#read',
    start: 'top 80%',
    end: 'bottom top',
    onToggle: (self) => {
      inRead = self.isActive;
      syncCta();
    },
  });

  // nav hides on the way down, returns on the way up
  const nav = must<HTMLElement>('#nav');
  // the bar takes the colour of whatever it sits over, and marks where you are
  const spyLinks = document.querySelectorAll<HTMLAnchorElement>('.nav__links a[data-spy]');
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
    gsap.from('.maker__art', {
      rotate: -3,
      y: 50,
      opacity: 0,
      duration: 1.1,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.maker__art', start: 'top 85%' },
    });
    gsap.from('.read__link span', {
      yPercent: 40,
      opacity: 0,
      duration: 1,
      ease: 'expo.out',
      stagger: 0.12,
      scrollTrigger: { trigger: '.read__link', start: 'top 88%' },
    });
  }

  // the running stitch is sewn through the wordmark as the page ends
  const stitch = document.querySelector<SVGElement>('.footer__stitch');
  if (stitch && !reduced) {
    gsap.fromTo(
      stitch,
      { clipPath: 'inset(0 100% 0 0)' },
      {
        clipPath: 'inset(0 0% 0 0)',
        ease: 'none',
        scrollTrigger: { trigger: '.footer', start: 'bottom 135%', end: 'bottom bottom', scrub: true },
      },
    );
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
    .from('.hero__eyebrow, .hero__sub, .hero__actions .btn', { y: 22, opacity: 0, duration: 1, stagger: 0.08 }, '-=1')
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
