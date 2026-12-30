'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { readCart } from './cart';
import { PRINTABLE } from './art';
import { whatsappUrl } from './contact';
import { drawMockup, type Product as Piece } from './mockup';
import { formatStartingPrice } from './products';
import { visitorCurrency } from './region';
import { lockPageScroll } from './scroll-lock';

/** The menu's sections. On the home page they are sections of the page; elsewhere they go back to it. */
const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/#wear', label: 'Wear it' },
  { href: '/#shop', label: 'On cloth' },
  { href: '/sketchbook', label: 'Sketchbook' },
] as const;

const HOVER_INTENT_MS = 140;
const CLICK_GRACE_MS = 700;

const PIECE_CARDS: ReadonlyArray<{ readonly piece: Piece; readonly name: string; readonly sub: string }> = [
  { piece: 'tee', name: 'T-shirts', sub: 'Men, women and children' },
  { piece: 'hoodie', name: 'Hoodies', sub: 'Men, women and children' },
];

/** The site's navbar and full-screen menu, for the pages that are not the home page. Same contents as the home page's menu. */
export function SiteNav() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const canvases = useRef<Partial<Record<Piece, HTMLCanvasElement | null>>>({});
  const drawn = useRef(false);
  const hoverTimer = useRef(0);
  const hoverOpenedAt = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    setCount(readCart().reduce((sum, line) => sum + line.quantity, 0));
  }, []);

  // the menu holds the page still while it is open
  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (!open) return;
    return lockPageScroll();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // the little mockups in the menu are drawn the first time it opens, from the first printable sketch
  useEffect(() => {
    const motif = PRINTABLE[0];
    if (!open || drawn.current || !motif) return;
    drawn.current = true;
    PIECE_CARDS.forEach(({ piece }) => {
      const canvas = canvases.current[piece];
      if (canvas) {
        drawMockup(canvas, piece, motif, canvas.width).catch((err: unknown) => console.error('Could not draw the menu preview', err));
      }
    });
  }, [open]);

  // with a mouse the menu opens on hover after a short pause of intent, as on the home page
  const canHover = (): boolean => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const onBurgerEnter = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.pointerType !== 'mouse' || open || !canHover()) return;
    hoverTimer.current = window.setTimeout(() => {
      hoverOpenedAt.current = performance.now();
      setOpen(true);
    }, HOVER_INTENT_MS);
  };
  const onBurgerLeave = (): void => window.clearTimeout(hoverTimer.current);
  const onBurgerClick = (): void => {
    window.clearTimeout(hoverTimer.current);
    // a click just after a hover-open is ignored, so the menu does not snap shut
    if (performance.now() - hoverOpenedAt.current < CLICK_GRACE_MS) return;
    setOpen((v) => !v);
  };

  return (
    <>
      <header className="nav" id="nav" data-theme="light">
        <a className="nav__logo" href="/" aria-label="Mythic Thread, home">
          <img src="/brand/logo.png" width="150" height="150" alt="" />
        </a>
        <button
          className="nav__menu"
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          onPointerEnter={onBurgerEnter}
          onPointerLeave={onBurgerLeave}
          onClick={onBurgerClick}
        >
          <span className="nav__menu-label" data-open="Menu" data-close="Close">
            {open ? 'Close' : 'Menu'}
          </span>
        </button>
        <a className="nav__cart" href="/#wear" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
          <svg className="nav__cart-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path className="nav__cart-bag" d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <path className="nav__cart-handle" d="M16 10a4 4 0 0 1-8 0" />
          </svg>
          <span className="nav__count" hidden={count === 0}>
            {count}
          </span>
        </a>
      </header>
      <div className="menu" id="menu" aria-hidden={!open}>
        <nav className="menu__nav" aria-label="Menu">
          <ol className="menu__list">
            {LINKS.map((link, index) => (
              <li key={link.href} style={{ ['--i' as string]: index }}>
                <a href={link.href} aria-current={link.href === '/sketchbook' ? 'page' : undefined} onClick={() => setOpen(false)}>
                  {link.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="menu__shop">
          <h3 className="menu__shop-head">Shop</h3>
          <div className="menu__pieces">
            {PIECE_CARDS.map(({ piece, name, sub }) => (
              <a key={piece} className="menu__piece" href="/#wear" data-piece={piece} onClick={() => setOpen(false)}>
                <canvas
                  ref={(el) => {
                    canvases.current[piece] = el;
                  }}
                  width={360}
                  height={360}
                  aria-hidden="true"
                />
                <span className="menu__piece-name">{name}</span>
                <span className="menu__piece-sub">{sub}</span>
                <span className="menu__piece-price">{formatStartingPrice(piece, visitorCurrency())}</span>
              </a>
            ))}
          </div>
          <p className="menu__later">Coming later: tote bags, blouses and jackets</p>
        </div>
        <div className="menu__info">
          <div>
            <h3>Say hello</h3>
            <a href={whatsappUrl('Hi Mythic Thread, I found you on your website and would like to know more.')} target="_blank" rel="noopener noreferrer">
              WhatsApp ↗
            </a>
            <a href="/returns" onClick={() => setOpen(false)}>
              Refunds and cancellations
            </a>
            <a href="/contact" onClick={() => setOpen(false)}>
              Contact us
            </a>
          </div>
          <div>
            <h3>Follow us</h3>
            <a className="follow-link" href="https://www.instagram.com/mythicthreadshop" target="_blank" rel="noopener noreferrer">
              <FollowIcon name="instagram" />
              Instagram
            </a>
            <a className="follow-link" href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer">
              <FollowIcon name="facebook" />
              Facebook
            </a>
          </div>
          <p className="menu__copy">© 2026 Mythic Thread</p>
        </div>
      </div>
    </>
  );
}

/** The social icons the home page's menu uses, drawn as they are there. */
function FollowIcon({ name }: { readonly name: 'instagram' | 'facebook' }) {
  return (
    <svg className="follow-link__icon" viewBox="0 0 24 24" aria-hidden="true">
      {name === 'instagram' ? (
        <path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z" />
      ) : (
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      )}
    </svg>
  );
}
