'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Lenis from 'lenis';
import { useSmoothScroller } from './scroll-lock';
import { SiteFooter } from './site-footer';
import { SiteNav } from './site-nav';

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Space kept between a section and the fixed navbar when the contents jump to it. */
const JUMP_GAP = 24;

interface ContentsEntry {
  readonly id: string;
  readonly label: string;
}

/** Gives each section an id from its heading, and lists the sections for the contents. */
function readContents(page: HTMLElement): ContentsEntry[] {
  const used = new Set<string>();
  return Array.from(page.querySelectorAll<HTMLElement>('section')).flatMap((section) => {
    const heading = section.querySelector('h2')?.textContent?.trim() ?? '';
    if (heading === '') return [];
    if (section.id === '') {
      const base = heading
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      let id = `section-${base}`;
      for (let n = 2; used.has(id); n += 1) id = `section-${base}-${n}`;
      section.id = id;
    }
    used.add(section.id);
    return [{ id: section.id, label: heading }];
  });
}

/**
 * The same smooth scrolling as the home page and the sketchbook, and each section of the page rises
 * into place as it reaches the screen. Reduced motion keeps the native scroll and shows everything at once.
 */
function usePolicyMotion(pageRef: { readonly current: HTMLElement | null }, lenisRef: { current: Lenis | null }): void {
  useEffect(() => {
    const page = pageRef.current;
    if (!page || reducedMotion()) return;

    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenisRef.current = lenis;
    useSmoothScroller(lenis);
    let frame = 0;
    const tick = (time: number): void => {
      lenis.raf(time);
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);

    page.classList.add('is-revealing');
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
    page.querySelectorAll('section').forEach((section) => observer.observe(section));

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      useSmoothScroller(null);
      lenisRef.current = null;
      lenis.destroy();
    };
  }, [pageRef, lenisRef]);
}

/**
 * The frame shared by the written pages: the navbar, the title and opening line, a table of contents
 * built from the section headings, the sections themselves, and the site footer.
 */
export function PolicyLayout({ title, lead, children }: { readonly title: string; readonly lead: ReactNode; readonly children: ReactNode }) {
  const pageRef = useRef<HTMLElement | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [contents, setContents] = useState<readonly ContentsEntry[]>([]);
  usePolicyMotion(pageRef, lenisRef);

  useEffect(() => {
    const page = pageRef.current;
    if (page) setContents(readContents(page));
  }, []);

  const jumpTo = (id: string) => (event: MouseEvent<HTMLAnchorElement>): void => {
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    // the section lands just below the fixed navbar
    const navHeight = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0;
    // offsets ignore the reveal's translate, so a section that has not risen yet is still measured in place
    let documentTop = 0;
    for (let el: HTMLElement | null = target; el; el = el.offsetParent as HTMLElement | null) documentTop += el.offsetTop;
    const top = documentTop - (navHeight + JUMP_GAP);
    const lenis = lenisRef.current;
    if (lenis) lenis.scrollTo(top);
    else window.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <>
      <a className="skip" href="#policy">
        Skip to content
      </a>
      <SiteNav />
      <main className="policy policy--nav" id="policy" ref={pageRef}>
        <div className="policy__head">
          <h1>{title}</h1>
          <p className="policy__lead">{lead}</p>
        </div>
        <div className="policy__body">
          {contents.length > 0 && (
            <nav className="policy__contents" aria-label="Contents">
              <p className="policy__contents-title">On this page</p>
              <ol>
                {contents.map((entry) => (
                  <li key={entry.id}>
                    <a href={`#${entry.id}`} onClick={jumpTo(entry.id)}>
                      {entry.label}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="policy__text">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
