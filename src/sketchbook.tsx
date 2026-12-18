'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import Lenis from 'lenis';
import { SKETCHBOOK, SKETCH_CATEGORIES, categoryOf } from './art';
import { lockPageScroll, useSmoothScroller } from './scroll-lock';
import { SiteNav } from './site-nav';
import { SiteFooter } from './site-footer';

/** The category row: every drawing, or the drawings in one of the picker's groups. */
const CATEGORY_CHOICES = ['All', ...SKETCH_CATEGORIES] as const;
type CategoryChoice = (typeof CATEGORY_CHOICES)[number];

/** The bento rhythm: one large tile, then tall and small tiles that pack around it. */
const PATTERN = ['big', 'small', 'tall', 'small', 'small', 'tall', 'small', 'small'] as const;

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** How far a drag must travel, as a share of the screen width, before it turns the page to the next drawing. */
const SWIPE_SHARE = 0.2;

/** An open drag: where it began and how far it has come. */
interface Swipe {
  readonly id: number;
  readonly startX: number;
  readonly startY: number;
  dx: number;
  axis: 'x' | 'y' | null;
}

/** Every drawing from the sketchbook, in a bento grid. Shared with the sketch picker through art.ts. */
export function Sketchbook() {
  const gridRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [category, setCategory] = useState<CategoryChoice>('All');
  const items = useMemo(
    () => (category === 'All' ? SKETCHBOOK : SKETCHBOOK.filter((art) => categoryOf(art) === category)),
    [category],
  );
  const current = openIndex === null ? undefined : items[openIndex];
  const viewRef = useRef<HTMLElement>(null);
  const swipe = useRef<Swipe | null>(null);
  // the drawing that comes in next slides from this side: -1 from the left, 1 from the right, 0 not at all
  const enterFrom = useRef<0 | 1 | -1>(0);

  // the same smooth scrolling as the home page
  useEffect(() => {
    if (reducedMotion()) return;
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    useSmoothScroller(lenis);
    let frame = 0;
    const tick = (time: number): void => {
      lenis.raf(time);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      lenis.destroy();
      useSmoothScroller(null);
    };
  }, []);

  // the enlarged view: open as a modal, with the page behind it held still
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openIndex === null) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const release = lockPageScroll();
    return release;
  }, [openIndex]);

  /** Turn the enlarged view to the next (1) or previous (-1) drawing, wrapping at the ends. */
  const go = (delta: 1 | -1): void => {
    if (openIndex === null) return;
    enterFrom.current = delta;
    setOpenIndex((i) => (i === null ? i : (i + delta + items.length) % items.length));
  };

  // the new drawing slides in from the side the reader turned towards
  useLayoutEffect(() => {
    const view = viewRef.current;
    const from = enterFrom.current;
    enterFrom.current = 0;
    if (!view || from === 0 || reducedMotion()) return;
    view.animate([{ transform: `translateX(${from * 100}vw)` }, { transform: 'translateX(0)' }], {
      duration: 380,
      easing: EASE_OUT,
    });
  }, [openIndex]);

  // a horizontal drag follows the finger; a long enough one turns the page, a short one springs back.
  // A mostly vertical movement is left to the page, so it still scrolls.
  const onSwipeStart = (event: PointerEvent<HTMLElement>): void => {
    if (swipe.current || openIndex === null) return;
    swipe.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, axis: null };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onSwipeMove = (event: PointerEvent<HTMLElement>): void => {
    const drag = swipe.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.axis === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (drag.axis !== 'x') return;
    drag.dx = dx;
    event.currentTarget.style.transform = `translateX(${dx}px)`;
  };
  const onSwipeEnd = (event: PointerEvent<HTMLElement>): void => {
    const drag = swipe.current;
    if (!drag || drag.id !== event.pointerId) return;
    swipe.current = null;
    if (drag.axis !== 'x') return;
    const view = event.currentTarget;
    view.style.transform = '';
    const threshold = Math.min(window.innerWidth * SWIPE_SHARE, 120);
    if (Math.abs(drag.dx) > threshold && !reducedMotion()) {
      const delta: 1 | -1 = drag.dx < 0 ? 1 : -1;
      const out = view.animate(
        [{ transform: `translateX(${drag.dx}px)` }, { transform: `translateX(${-delta * window.innerWidth}px)` }],
        { duration: 240, easing: 'ease-in', fill: 'forwards' },
      );
      out.onfinish = () => go(delta);
    } else if (Math.abs(drag.dx) > threshold) {
      go(drag.dx < 0 ? 1 : -1);
    } else {
      view.animate([{ transform: `translateX(${drag.dx}px)` }, { transform: 'translateX(0)' }], { duration: 280, easing: EASE_OUT });
    }
  };

  // each drawing rises into place as it scrolls into view; a newly chosen group reveals its drawings the same way
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || reducedMotion()) return;
    grid.classList.add('is-revealing');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    grid.querySelectorAll('.sketchbook__item').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  return (
    <>
    <SiteNav />
    <main className="sketchbook" id="sketchbook">
      <h1 className="sketchbook__title">Sketchbook</h1>
      <div className="segmented sketchbook__cats" role="radiogroup" aria-label="Category">
        {CATEGORY_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            aria-checked={choice === category}
            onClick={() => {
              setCategory(choice);
              setOpenIndex(null);
            }}
          >
            {choice}
          </button>
        ))}
      </div>
      <div className="sketchbook__grid" ref={gridRef}>
        {items.map((art, index) => (
          <figure
            key={art.id}
            className={`sketchbook__item sketchbook__item--${PATTERN[index % PATTERN.length] ?? 'small'}`}
          >
            <button type="button" className="sketchbook__open" onClick={() => setOpenIndex(index)} aria-label={`Open ${art.title}`}>
              <img src={art.src} alt="" loading="lazy" decoding="async" />
            </button>
          </figure>
        ))}
      </div>
      <dialog
        ref={dialogRef}
        className="sketchbook__lightbox"
        aria-label="Sketch"
        onClose={() => setOpenIndex(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpenIndex(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') go(1);
          else if (event.key === 'ArrowLeft') go(-1);
        }}
      >
        {current && openIndex !== null && (
          <figure
            key={openIndex}
            ref={viewRef}
            className="sketchbook__view"
            onPointerDown={onSwipeStart}
            onPointerMove={onSwipeMove}
            onPointerUp={onSwipeEnd}
            onPointerCancel={onSwipeEnd}
          >
            <img src={current.src} alt={current.title} draggable={false} />
            <figcaption className="sketchbook__caption">
              <span className="sketchbook__count">
                {String(openIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
              </span>
              <span className="sketchbook__name">{current.title}</span>
            </figcaption>
          </figure>
        )}
        <button type="button" className="sketchbook__close" onClick={() => setOpenIndex(null)} aria-label="Close">
          &times;
        </button>
        <button type="button" className="sketchbook__nav sketchbook__nav--prev" onClick={() => go(-1)} aria-label="Previous sketch">
          &larr;
        </button>
        <button type="button" className="sketchbook__nav sketchbook__nav--next" onClick={() => go(1)} aria-label="Next sketch">
          &rarr;
        </button>
      </dialog>
    </main>
    <SiteFooter />
    </>
  );
}

