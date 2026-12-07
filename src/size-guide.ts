/**
 * The size guide: a sheet that rises from the bottom on phones and a drawer from the right on wider
 * screens. Each size is a card with its garment measurements; the chosen size is marked and can be
 * picked from here.
 *
 * Changing the fit rebuilds the cards with a short fade. Changing the units or the size only updates
 * the text and the marks in place, so nothing flickers.
 */
import { PIECES, type Fit, type Product } from './products';
import { lockPageScroll } from './scroll-lock';

type Unit = 'in' | 'cm';

const CM_PER_INCH = 2.54;

/** The four measurements the diagrams and legend show, with the chart names each one can go by. */
const MEASURES: ReadonlyArray<{ readonly key: string; readonly names: readonly string[] }> = [
  { key: 'chest', names: ['chest'] },
  { key: 'length', names: ['length', 'total length'] },
  { key: 'shoulder', names: ['shoulder'] },
  { key: 'sleeve', names: ['sleeve length', 'sleeve length, fleece'] },
];

export interface SizeGuide {
  readonly open: (product: Product, fit: Fit, size: string) => void;
}

function must<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing required element: ${selector}`);
  return el;
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Measurements are stored in inches; centimetres are shown to the nearest half centimetre. */
function formatMeasure(inches: number, unit: Unit): string {
  if (unit === 'in') return `${inches} in`;
  return `${Math.round(inches * CM_PER_INCH * 2) / 2} cm`;
}

function segment(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', 'false');
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

/** `onPick` is told when the visitor chooses a size or fit from the guide. */
export function initSizeGuide(onPick: (fit: Fit, size: string) => void): SizeGuide {
  const dialog = must<HTMLDialogElement>('#sizeGuide');
  const title = must<HTMLElement>('#guide-h');
  const fitBox = must<HTMLElement>('#guideFits');
  const unitBox = must<HTMLElement>('#guideUnits');
  const track = must<HTMLUListElement>('#guideCards');
  const prev = must<HTMLButtonElement>('#guidePrev');
  const next = must<HTMLButtonElement>('#guideNext');
  const tabs = dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  const panels = dialog.querySelectorAll<HTMLElement>('[data-panel]');

  let product: Product = 'tee';
  let fit: Fit = PIECES.tee.fits[0] as Fit;
  let size = fit.usual;
  let unit: Unit = 'in';
  let chipsFor: Product | null = null;
  let cards: HTMLLIElement[] = [];
  let releaseScroll: (() => void) | null = null;

  /** Centre a card in the rail. */
  const centre = (card: HTMLElement): void => {
    track.scrollLeft = card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
  };

  const updateNav = (): void => {
    prev.disabled = track.scrollLeft <= 1;
    next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 1;
  };

  // the units never change their buttons, so they are made once
  unitBox.replaceChildren(
    ...(['in', 'cm'] as const).map((u) => {
      const b = segment(u === 'in' ? 'Inches' : 'CM', () => {
        unit = u;
        refresh();
      });
      b.dataset['unit'] = u;
      return b;
    }),
  );

  function makeCard(label: string): HTMLLIElement {
    const li = document.createElement('li');
    li.className = 'guide__card';

    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'guide__card-head';
    head.textContent = label;
    head.addEventListener('click', () => {
      size = label;
      onPick(fit, size);
      refresh();
    });

    const list = document.createElement('dl');
    fit.rows.forEach(([name]) => {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = name;
      row.append(dt, document.createElement('dd'));
      list.append(row);
    });

    li.append(head, list);
    return li;
  }

  /** Make one card per size of the current fit. */
  function buildCards(): void {
    cards = fit.sizes.map((label) => makeCard(label));
    track.replaceChildren(...cards);
  }

  /** The fit buttons depend on the piece, so they are rebuilt only when the piece changes. */
  function syncFitChips(): void {
    if (chipsFor === product) return;
    chipsFor = product;
    const fits = PIECES[product].fits;
    fitBox.hidden = fits.length < 2;
    fitBox.replaceChildren(
      ...fits.map((f) => {
        const b = segment(f.name, () => chooseFit(f));
        b.dataset['fit'] = f.id;
        return b;
      }),
    );
  }

  /** Bring the text, the marks and the labels in line with the current choices. */
  function refresh(): void {
    title.textContent = `${PIECES[product].name} size guide`;
    fitBox.querySelectorAll<HTMLElement>('[data-fit]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset['fit'] === fit.id));
    });
    unitBox.querySelectorAll<HTMLElement>('[data-unit]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset['unit'] === unit));
    });
    // the how-to-measure tab shows this size's numbers beside the diagram
    const sizeAt = fit.sizes.indexOf(size);
    const valueOf = (key: string): number | undefined => {
      const measure = MEASURES.find((m) => m.key === key);
      const row = measure ? fit.rows.find(([name]) => measure.names.includes(name.toLowerCase())) : undefined;
      return row && sizeAt >= 0 ? row[1][sizeAt] : undefined;
    };
    dialog.querySelectorAll<HTMLElement>('[data-value]').forEach((el) => {
      const value = valueOf(el.dataset['value'] ?? '');
      el.textContent = value === undefined ? '' : formatMeasure(value, unit);
    });
    // a measure the chart does not have leaves the diagram and the legend
    dialog.querySelectorAll<HTMLElement | SVGElement>('[data-measure]').forEach((el) => {
      el.toggleAttribute('hidden', valueOf(el.dataset['measure'] ?? '') === undefined);
    });
    const measureFor = dialog.querySelector<HTMLElement>('#measureFor');
    if (measureFor) measureFor.textContent = `${PIECES[product].name}, ${fit.name} fit, size ${size}`;
    dialog.querySelectorAll<SVGElement>('[data-figure]').forEach((fig) => {
      fig.toggleAttribute('hidden', fig.dataset['figure'] !== product);
    });

    cards.forEach((li, i) => {
      const picked = fit.sizes[i] === size;
      li.dataset['picked'] = String(picked);
      li.querySelector('.guide__card-head')?.setAttribute('aria-pressed', String(picked));
      li.querySelectorAll('dd').forEach((dd, r) => {
        const value = fit.rows[r]?.[1][i];
        dd.textContent = value === undefined ? '' : formatMeasure(value, unit);
      });
    });
  }

  /** Switch fit: the cards fade out, change, and fade back in. */
  function chooseFit(next: Fit): void {
    if (next === fit) return;
    fit = next;
    size = next.usual;
    onPick(fit, size);

    const swap = (): void => {
      buildCards();
      refresh();
      const picked = track.querySelector<HTMLElement>('[data-picked="true"]');
      if (picked) centre(picked);
      updateNav();
      if (!reducedMotion()) {
        track.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], {
          duration: 260,
          easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
        });
      }
    };

    if (reducedMotion()) {
      swap();
      return;
    }
    const out = track.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 110,
      easing: 'ease-in',
      fill: 'forwards',
    });
    out.onfinish = () => {
      out.cancel();
      swap();
    };
  }

  const step = (direction: 1 | -1): void => {
    const first = track.querySelector<HTMLElement>('.guide__card');
    if (!first) return;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: direction * (first.offsetWidth + gap), behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  track.addEventListener('scroll', updateNav, { passive: true });

  const showTab = (name: string): void => {
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset['tab'] === name)));
    panels.forEach((p) => (p.hidden = p.dataset['panel'] !== name));
  };
  tabs.forEach((t) => t.addEventListener('click', () => showTab(t.dataset['tab'] ?? 'chart')));
  dialog.querySelectorAll('[data-guide-close]').forEach((b) => b.addEventListener('click', () => dialog.close()));
  // a click on the dimmed page beside the sheet or drawer closes it
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // the page behind a modal dialog still scrolls, so the lock is held while it is open
  dialog.addEventListener('close', () => {
    releaseScroll?.();
    releaseScroll = null;
  });

  return {
    open: (nextProduct, nextFit, nextSize) => {
      product = nextProduct;
      fit = nextFit;
      size = nextSize;
      showTab('chart');
      if (!dialog.open) {
        dialog.showModal();
        releaseScroll = lockPageScroll();
      }
      syncFitChips();
      buildCards();
      refresh();
      // centring needs the dialog on screen, so it runs after showModal
      const picked = track.querySelector<HTMLElement>('[data-picked="true"]');
      if (picked) centre(picked);
      updateNav();
    },
  };
}
