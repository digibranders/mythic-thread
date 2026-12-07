import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Lenis from 'lenis';
import './style.css';
import { SKETCHBOOK } from './art';
import { lockPageScroll, useSmoothScroller } from './scroll-lock';
import { SiteNav } from './site-nav';
import { SiteFooter } from './site-footer';

/** The bento rhythm: one large tile, then tall and small tiles that pack around it. */
const PATTERN = ['big', 'small', 'tall', 'small', 'small', 'tall', 'small', 'small'] as const;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// the same smooth scrolling as the home page
if (!reduced) {
  const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  useSmoothScroller(lenis);
  const frame = (time: number): void => {
    lenis.raf(time);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

/** Every drawing from the sketchbook, in a bento grid. Shared with the sketch picker through art.ts. */
export function Sketchbook() {
  const gridRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const current = openIndex === null ? undefined : SKETCHBOOK[openIndex];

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

  const step = (delta: number): void => {
    setOpenIndex((i) => (i === null ? i : (i + delta + SKETCHBOOK.length) % SKETCHBOOK.length));
  };

  // each drawing rises into place as it scrolls into view
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || reduced) return;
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
  }, []);

  return (
    <>
    <SiteNav />
    <main className="sketchbook" id="sketchbook">
      <h1 className="sketchbook__title">Sketchbook</h1>
      <div className="sketchbook__grid" ref={gridRef}>
        {SKETCHBOOK.map((art, index) => (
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
          if (event.key === 'ArrowRight') step(1);
          else if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        {current && openIndex !== null && (
          <figure className="sketchbook__view">
            <img src={current.src} alt={current.title} />
            <figcaption className="sketchbook__caption">
              <span className="sketchbook__count">
                {String(openIndex + 1).padStart(2, '0')} / {String(SKETCHBOOK.length).padStart(2, '0')}
              </span>
              <span className="sketchbook__name">{current.title}</span>
            </figcaption>
          </figure>
        )}
        <button type="button" className="sketchbook__close" onClick={() => setOpenIndex(null)} aria-label="Close">
          &times;
        </button>
        <button type="button" className="sketchbook__nav sketchbook__nav--prev" onClick={() => step(-1)} aria-label="Previous sketch">
          &larr;
        </button>
        <button type="button" className="sketchbook__nav sketchbook__nav--next" onClick={() => step(1)} aria-label="Next sketch">
          &rarr;
        </button>
      </dialog>
    </main>
    <SiteFooter />
    </>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing the sketchbook root');
createRoot(root).render(<Sketchbook />);
