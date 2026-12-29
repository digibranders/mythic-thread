/**
 * The welcome offer: a quiet sheet that asks for an email address in return for a tenth off the first order.
 * It shows after the visitor has had a look around, and only where online checkout is open. Closed without
 * signing up, it is offered again a week later; after signing up it never returns.
 */
import { WELCOME_DISCOUNT_PERCENT } from './pricing';
import { lockPageScroll } from './scroll-lock';

const SEEN_KEY = 'mt-welcome';
/** How long a visitor looks around before being asked, or how far they scroll, whichever comes first. */
const WAIT_MS = 12_000;
const SCROLL_SCREENS = 1.2;
const RETRY_MS = 4_000;
const REPEAT_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const JOINED = 'joined';
/** Matches the closing animation in style.css. */
const CLOSE_MS = 320;

/** `stored` is what this browser kept: nothing, the time the offer was last shown, or that they signed up. */
export function shouldOffer(stored: string | null, now: number): boolean {
  if (stored === JOINED) return false;
  const shownAt = Number(stored ?? Number.NaN);
  return !Number.isFinite(shownAt) || now - shownAt >= REPEAT_AFTER_MS;
}

function must<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing required element: ${selector}`);
  return el;
}

// storage can be blocked; the offer then simply shows again on the next visit
function kept(): string | null {
  try {
    return window.localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function remember(value: string): void {
  try {
    window.localStorage.setItem(SEEN_KEY, value);
  } catch {
    /* nothing to keep it in */
  }
}

export function initWelcome(): void {
  if (!shouldOffer(kept(), Date.now())) return;
  const dialog = must<HTMLDialogElement>('#welcome');
  const form = must<HTMLFormElement>('#welcomeForm');
  const done = must<HTMLElement>('#welcomeDone');
  const email = must<HTMLInputElement>('#welcomeEmail');
  const error = must<HTMLElement>('#welcomeError');
  const join = must<HTMLButtonElement>('#welcomeJoin');
  dialog.querySelectorAll<HTMLElement>('[data-welcome-percent]').forEach((el) => {
    el.textContent = `${WELCOME_DISCOUNT_PERCENT}%`;
  });

  let release: (() => void) | null = null;
  let timer = 0;

  const open = (): void => {
    window.clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
    // never on top of the cart, the menu or the size guide: ask again a little later
    if (document.documentElement.classList.contains('scroll-locked') || document.querySelector('dialog[open]')) {
      timer = window.setTimeout(open, RETRY_MS);
      return;
    }
    remember(String(Date.now()));
    release = lockPageScroll();
    dialog.showModal();
  };
  const onScroll = (): void => {
    if (window.scrollY > window.innerHeight * SCROLL_SCREENS) open();
  };

  // the page lock hides the overflow, but a touch or the wheel can still move the page behind on some phones,
  // so the gesture is stopped here unless it is scrolling the sheet itself
  const holdPage = (e: Event): void => {
    if (e.target === dialog || dialog.scrollHeight <= dialog.clientHeight) e.preventDefault();
  };
  dialog.addEventListener('touchmove', holdPage, { passive: false });
  dialog.addEventListener('wheel', holdPage, { passive: false });

  // the sheet slides away before the dialog is closed; with reduced motion it goes at once
  const close = (): void => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialog.close();
      return;
    }
    dialog.classList.add('is-closing');
    // a timer rather than animationend, which may never fire in a background tab
    window.setTimeout(() => dialog.close(), CLOSE_MS);
  };
  // the Escape key
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  dialog.addEventListener('close', () => {
    dialog.classList.remove('is-closing');
    release?.();
    release = null;
  });
  dialog.querySelectorAll('[data-welcome-close]').forEach((el) => el.addEventListener('click', close));
  // a press on the shade around the sheet closes it
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void submit();
  });

  async function submit(): Promise<void> {
    error.textContent = '';
    join.disabled = true;
    try {
      const response = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email.value }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        error.textContent = data.error ?? 'We could not sign you up just now. Please try again.';
        return;
      }
      remember(JOINED);
      form.hidden = true;
      done.hidden = false;
      done.focus();
    } catch (err) {
      console.error(err);
      error.textContent = 'We could not reach the shop. Please check your connection and try again.';
    } finally {
      join.disabled = false;
    }
  }

  timer = window.setTimeout(open, WAIT_MS);
  window.addEventListener('scroll', onScroll, { passive: true });
}
