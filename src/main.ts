import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ARTWORKS, PICKER, PRINTABLE, SKETCH_CATEGORIES, categoryOf, heroSketches, loadImage, printLayer, type Artwork } from './art';
import { buildPlate } from './plate';
import { initCarousel } from './carousel';
import { COLOURS, PIECES, fitPrice, formatPriceFor, formatStartingPrice, type Colour, type Fit } from './products';
import { visitorCurrency } from './region';
import { initCtaHover } from './cta';
import { whatsappUrl } from './contact';
import { initCart, loadShop, type CartUi, type Shop } from './cart-ui';
import { initWelcome } from './welcome';
import { MAX_QUANTITY, formatMoney, unitPrice } from './pricing';
import { initSizeGuide } from './size-guide';
import { useSmoothScroller } from './scroll-lock';
import { drawMockup, WearStage, type Product } from './mockup';
import { initFooterName } from './footer-name';
import { initMusic } from './music';

gsap.registerPlugin(ScrollTrigger);

function must<T extends Element>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing required element: ${selector}`);
  return el;
}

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
async function drawPieceThumbs(motif: Artwork, colour: Colour): Promise<void> {
  const run = ++thumbRun;
  const cards = document.querySelectorAll<HTMLCanvasElement>('canvas[data-thumb]');
  for (const card of cards) {
    const product: Product = card.dataset.thumb === 'hoodie' ? 'hoodie' : 'tee';
    await drawMockup(card, product, motif, card.width, colour);
    if (run !== thumbRun) return;
    // let the browser breathe between draws
    await new Promise<void>((r) => setTimeout(r, 0));
  }
}

/* ───────── wear-it configurator ───────── */
function initConfigurator(stage: WearStage, plates: readonly HTMLCanvasElement[], shop: Shop, cart: CartUi): void {
  const thumbBox = must<HTMLElement>('#thumbs');
  const swatchBox = must<HTMLElement>('#swatches');
  const sizeBox = must<HTMLElement>('#sizes');
  const fitBox = must<HTMLElement>('#fits');
  const fitField = must<HTMLElement>('#fitField');
  const sizeName = must<HTMLElement>('#sizeName');
  const addLabel = must<HTMLElement>('#addLabel');
  const addPrice = must<HTMLElement>('#addPrice');
  const sketchName = must<HTMLElement>('#sketchName');
  const colourName = must<HTMLElement>('#colourName');
  const pieceName = must<HTMLElement>('#pieceName');
  const pieceUnisex = must<HTMLElement>('#pieceUnisex');
  const piecePrice = must<HTMLElement>('#piecePrice');
  const priceNote = must<HTMLElement>('#priceNote');
  const sizeNote = must<HTMLElement>('#sizeNote');
  const askPiece = must<HTMLAnchorElement>('#askPiece');
  const addToCart = must<HTMLButtonElement>('#addToCart');

  let product: Product = 'tee';
  let motifIdx = 0;
  let colour: Colour = COLOURS[0] as Colour;
  let fit: Fit = PIECES.tee.fits[0] as Fit;
  let size = fit.usual;
  let quantity = 1;

  // on phones the buy button scrolls away with the options, so a slim bar keeps it in reach
  const buyBar = must<HTMLElement>('#buyBar');
  const buyBarAdd = must<HTMLButtonElement>('#buyBarAdd');
  const buyBarThumb = must<HTMLCanvasElement>('#buyBarThumb');
  const buyBarName = must<HTMLElement>('#buyBarName');
  const buyBarMeta = must<HTMLElement>('#buyBarMeta');
  let buyBarThumbKey = '';
  /** The bar shows the piece as it is being chosen, so its thumbnail follows the product, sketch and colour. */
  const drawBuyBarThumb = (): void => {
    const motif = motifNow();
    const key = `${product}|${fit.id}|${colour.id}|${motif.id}`;
    if (key === buyBarThumbKey) return;
    buyBarThumbKey = key;
    drawMockup(buyBarThumb, product, motif, buyBarThumb.width, colour, fit.id).catch((err: unknown) =>
      console.error('Could not draw the buy bar preview', err),
    );
  };
  const wearSection = must<HTMLElement>('#wear');
  let buttonInView = true;
  let wearInView = false;
  // the bar waits until the size row has scrolled past, so the options stay whole in the first frame
  const sizeRow = must<HTMLElement>('.ctl--size');
  let sizePassed = false;
  const syncBuyBar = (): void => {
    const show = !buttonInView && wearInView && !addToCart.hidden && sizePassed;
    buyBar.classList.toggle('is-on', show);
    buyBar.inert = !show;
  };
  new IntersectionObserver(([entry]) => {
    buttonInView = entry?.isIntersecting ?? true;
    syncBuyBar();
  }).observe(addToCart);
  new IntersectionObserver(([entry]) => {
    wearInView = entry?.isIntersecting ?? false;
    syncBuyBar();
  }).observe(wearSection);
  new IntersectionObserver(([entry]) => {
    sizePassed = !!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0;
    syncBuyBar();
  }).observe(sizeRow);
  buyBarAdd.addEventListener('click', () => addToCart.click());

  const guide = initSizeGuide((nextFit, nextSize) => {
    fit = nextFit;
    size = nextSize;
    markChosen();
    apply();
  });
  must<HTMLButtonElement>('#sizeGuideOpen').addEventListener('click', () => guide.open(product, fit, size));

  const radio = (group: Element, pick: (btn: HTMLElement) => boolean): void => {
    group.querySelectorAll<HTMLElement>('[role="radio"]').forEach((btn) => {
      btn.setAttribute('aria-checked', String(pick(btn)));
    });
  };

  const motifNow = (): Artwork => PICKER[motifIdx] ?? (PICKER[0] as Artwork);

  /** Text that follows the choice: names, price, size chart and the WhatsApp message. */
  const describe = (): void => {
    const piece = PIECES[product];
    const motif = motifNow();
    sketchName.textContent = motif.title;
    colourName.textContent = colour.name;
    pieceName.textContent = piece.name;
    pieceUnisex.hidden = fit.unisex !== true;
    const inRupees = unitPrice(product, fit.id, size, 'INR', shop.testPrices);
    // the price is shown in the visitor's currency: rupees for India, dollars elsewhere
    const currency = visitorCurrency();
    const shown = unitPrice(product, fit.id, size, currency, shop.testPrices);
    const announced = fitPrice(product, fit.id, size);
    const isTest = (currency === 'INR' ? announced.inr : announced.usd) === null && shown !== null;
    piecePrice.textContent = isTest && shown !== null ? formatMoney(shown, currency) : formatPriceFor(announced, currency);
    piecePrice.dataset['test'] = String(isTest);
    // rupee prices carry the tax and delivery line; dollar prices are an estimate, as payment is in rupees
    const priced = (currency === 'INR' ? announced.inr : announced.usd) !== null;
    priceNote.hidden = !priced;
    priceNote.textContent = currency === 'INR' ? 'Taxes included. Free delivery in India.' : 'About. Charged in rupees at checkout.';
    // where the price depends on the age band, the band prices sit under the sizes
    const bands = fit.priceBands ?? [];
    sizeNote.hidden = bands.length === 0;
    sizeNote.textContent = bands
      .map((band) => `${band.label}: ${formatPriceFor(fitPrice(product, fit.id, band.size), currency)}`)
      .join(' · ');
    // buying is offered only where payment works and the piece has a price
    addToCart.hidden = shop.mode === 'off' || inRupees === null;
    addPrice.textContent = inRupees === null ? '' : formatMoney(inRupees * quantity, 'INR');
    sizeName.textContent = size;
    buyBarName.textContent = `${piece.name}, ${colour.name}`;
    buyBarMeta.textContent = `${size} · ${addPrice.textContent}`;
    drawBuyBarThumb();
    syncBuyBar();
    askPiece.href = whatsappUrl(
      `Hi Mythic Thread, I'm interested in the ${colour.name.toLowerCase()} ${piece.name.toLowerCase()}${piece.fits.length > 1 ? ` (${fit.name.toLowerCase()})` : ''}, size ${size}${quantity > 1 ? `, quantity ${quantity}` : ''}, with the "${motif.title}" sketch.`,
    );
  };

  /** Redraw the photographs: the big preview first, then the piece cards, so a click feels instant. */
  const apply = (animate = true): void => {
    describe();
    const motif = motifNow();
    void stage.setState(product, motif, colour, animate, fit.id).then(() => drawPieceThumbs(motif, colour));
  };

  const pickProduct = (next: Product): void => {
    product = next;
    showFits();
    document.querySelectorAll<HTMLElement>('[data-product]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.product === next));
    });
    apply();
  };

  document.querySelectorAll<HTMLButtonElement>('[data-product]').forEach((btn) => {
    btn.addEventListener('click', () => pickProduct(btn.dataset.product === 'hoodie' ? 'hoodie' : 'tee'));
  });
  // choosing a piece in the menu selects it here too
  document.querySelectorAll<HTMLAnchorElement>('[data-piece]').forEach((link) => {
    link.addEventListener('click', () => pickProduct(link.dataset.piece === 'hoodie' ? 'hoodie' : 'tee'));
  });

  const radioButton = (box: HTMLElement, className: string, label: string, checked: boolean, onPick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(checked));
    b.setAttribute('aria-label', label);
    b.dataset.hover = '';
    b.addEventListener('click', () => {
      radio(box, (x) => x === b);
      onPick();
    });
    box.append(b);
    return b;
  };

  const showSizes = (): void => {
    sizeBox.replaceChildren();
    fit.sizes.forEach((label) => {
      const b = radioButton(sizeBox, 'tile', `Size ${label}`, label === size, () => {
        size = label;
        describe();
      });
      b.textContent = label;
    });
  };

  /** Reflect a choice made in the size guide back onto the fit and size controls. */
  function markChosen(): void {
    radio(fitBox, (b) => b.textContent === fit.name);
    showSizes();
  }

  /** The fits of the chosen piece. A piece with a single fit shows no fit choice. */
  function showFits(): void {
    const fits = PIECES[product].fits;
    // a piece change starts from its first fit; a shared link keeps the fit it was sent with
    if (!fits.includes(fit)) {
      fit = fits[0] as Fit;
      size = fit.usual;
    }
    fitField.hidden = fits.length < 2;
    fitBox.replaceChildren();
    fits.forEach((option) => {
      const b = radioButton(fitBox, 'segment', option.name, option === fit, () => {
        fit = option;
        size = option.usual;
        showSizes();
        apply();
      });
      b.textContent = option.name;
    });
    showSizes();
  }

  COLOURS.forEach((c) => {
    const b = radioButton(swatchBox, 'swatch', c.name, c === colour, () => {
      colour = c;
      apply();
    });
    b.style.setProperty('--swatch', c.hex);
  });

  PICKER.forEach((m, i) => {
    const b = radioButton(thumbBox, 'thumb', m.title, i === motifIdx, () => {
      motifIdx = i;
      apply();
      // on phones the row scrolls sideways: bring the chosen sketch to the start of the row
      if (thumbBox.scrollWidth <= thumbBox.clientWidth) return;
      const offset = b.getBoundingClientRect().left - thumbBox.getBoundingClientRect().left + thumbBox.scrollLeft;
      thumbBox.scrollTo({ left: offset, behavior: reduced ? 'auto' : 'smooth' });
    });
    b.dataset['category'] = categoryOf(m);
    const c = document.createElement('canvas');
    c.width = 108;
    c.height = 144;
    // the shop's own sketches reuse their plates; the sketchbook's are drawn straight from their images.
    // The whole drawing is fitted inside the thumbnail, so no part of a sketch is cut off.
    const drawWhole = (source: CanvasImageSource, sw: number, sh: number): void => {
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const k = Math.min(c.width / sw, c.height / sh);
      const dw = sw * k;
      const dh = sh * k;
      ctx.drawImage(source, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    };
    const plate = plates[ARTWORKS.indexOf(m)];
    if (plate) drawWhole(plate, plate.width, plate.height);
    else void loadImage(m.src).then((img) => drawWhole(img, img.naturalWidth, img.naturalHeight)).catch((err: unknown) => console.error('Could not draw a thumbnail', err));
    b.append(c);
  });

  // the category row shows only the sketches in the chosen group, so the shopper can find what they want
  const catBox = must<HTMLElement>('#sketchCats');
  // the sideways "See more" tab is only needed when the sketches run past the edge of the screen
  const moreTab = must<HTMLButtonElement>('.thumbs__more');
  let shownCount = PICKER.length;
  // on desktop the sketches wrap into rows, so the first few rows show and a chevron opens the rest
  const expandBtn = must<HTMLButtonElement>('#thumbsExpand');
  const expandLabel = must<HTMLElement>('.thumbs__expand-label');
  const desktopView = window.matchMedia('(min-width: 700px)');
  const COLLAPSED_ROWS = 3;
  let expanded = false;
  const syncExpander = (count: number): void => {
    const columns = getComputedStyle(thumbBox).gridTemplateColumns.split(' ').filter(Boolean).length;
    const rows = Math.ceil(count / Math.max(columns, 1));
    const collapsible = desktopView.matches && rows > COLLAPSED_ROWS;
    thumbBox.classList.toggle('thumbs--collapsed', collapsible && !expanded);
    expandBtn.hidden = !collapsible;
    expandBtn.setAttribute('aria-expanded', String(collapsible && expanded));
    expandLabel.textContent = expanded ? 'See less' : 'See more';
  };
  expandBtn.addEventListener('click', () => {
    expanded = !expanded;
    syncExpander(shownCount);
    // closing from far down the list would leave the shopper past the picker, so bring it back into view
    if (!expanded && thumbBox.getBoundingClientRect().top < 0) {
      thumbBox.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    }
  });
  const updateMoreTab = (count: number): void => {
    shownCount = count;
    const style = getComputedStyle(thumbBox);
    const shown = thumbBox.querySelector<HTMLElement>('.thumb:not([hidden])');
    const step = (shown?.offsetWidth ?? 0) + (parseFloat(style.columnGap) || 0);
    const room = thumbBox.clientWidth - (parseFloat(style.paddingLeft) || 0);
    const fits = step === 0 || count * step <= room;
    moreTab.style.display = fits ? 'none' : '';
    thumbBox.classList.toggle('thumbs--full', fits);
    syncExpander(count);
  };
  window.addEventListener('resize', () => updateMoreTab(shownCount));
  updateMoreTab(PICKER.length);

  // Two steps, so the row never changes size while a sketch is still on screen. First the sketches that
  // leave fade out where they are. Then, while they are invisible, the layout changes once and the new
  // sketches fade in one after another. A quick second tap starts again from where the row is.
  let switchTimer = 0;
  const showCategory = (category: string): void => {
    window.clearTimeout(switchTimer);
    const thumbs = Array.from(thumbBox.querySelectorAll<HTMLElement>('.thumb'));
    const isWanted = (thumb: HTMLElement): boolean => category === 'All' || thumb.dataset['category'] === category;
    const count = thumbs.filter(isWanted).length;
    if (reduced) {
      thumbs.forEach((thumb) => {
        thumb.getAnimations().forEach((running) => running.cancel());
        thumb.hidden = !isWanted(thumb);
      });
      updateMoreTab(count);
      thumbBox.scrollLeft = 0;
      return;
    }
    // a sketch that was leaving but is wanted again fades back to its place
    thumbs.forEach((thumb) => {
      if (!isWanted(thumb) || thumb.hidden) return;
      const now = getComputedStyle(thumb).opacity;
      thumb.getAnimations().forEach((running) => running.cancel());
      const rest = getComputedStyle(thumb).opacity;
      thumb.animate([{ opacity: now }, { opacity: rest }], { duration: 180, easing: 'ease-out' });
    });
    const leaving = thumbs.filter((thumb) => !isWanted(thumb) && !thumb.hidden);
    leaving.forEach((thumb) => {
      const now = getComputedStyle(thumb).opacity;
      thumb.getAnimations().forEach((running) => running.cancel());
      thumb.animate(
        [
          { opacity: now, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.92)' },
        ],
        { duration: 180, easing: 'ease-in', fill: 'forwards' },
      );
    });
    switchTimer = window.setTimeout(() => {
      leaving.forEach((thumb) => {
        thumb.getAnimations().forEach((running) => running.cancel());
        thumb.hidden = true;
      });
      const arriving = thumbs.filter((thumb) => isWanted(thumb) && thumb.hidden);
      let delay = 0;
      arriving.forEach((thumb) => {
        thumb.hidden = false;
        const rest = getComputedStyle(thumb).opacity;
        thumb.animate(
          [
            { opacity: 0, transform: 'scale(0.92)' },
            { opacity: rest, transform: 'scale(1)' },
          ],
          { duration: 320, delay, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
        );
        delay += 22;
      });
      updateMoreTab(count);
      thumbBox.scrollLeft = 0;
    }, 180);
  };
  ['All', ...SKETCH_CATEGORIES].forEach((category, index) => {
    const chip = radioButton(catBox, 'segment', category, index === 0, () => showCategory(category));
    chip.textContent = category;
  });

  // the vertical "See more" tab moves the sketch row on by two sketches
  const thumbRow = must<HTMLElement>('#thumbs');
  must<HTMLButtonElement>('.thumbs__more').addEventListener('click', () => {
    const gap = parseFloat(getComputedStyle(thumbRow).columnGap) || 0;
    const first = thumbRow.querySelector<HTMLElement>('.thumb');
    const step = first ? first.offsetWidth + gap : 0;
    thumbRow.scrollBy({ left: step * 2, behavior: reduced ? 'auto' : 'smooth' });
  });

  // quantity: the stepper sets how many of this choice go into the cart in one click
  const qtyCount = must<HTMLElement>('#qtyCount');
  const qtyDown = must<HTMLButtonElement>('#qtyDown');
  const qtyUp = must<HTMLButtonElement>('#qtyUp');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** The number rolls in from the direction of the change, and the price on the button fades with it. */
  const rollQuantity = (direction: 1 | -1): void => {
    if (reduceMotion.matches) return;
    qtyCount.animate(
      [
        { transform: `translateY(${direction * 10}px)`, opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
    );
    addPrice.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  };
  const setQuantity = (next: number): void => {
    const clamped = Math.max(1, Math.min(MAX_QUANTITY, next));
    const changed = clamped !== quantity;
    const direction: 1 | -1 = clamped > quantity ? 1 : -1;
    quantity = clamped;
    qtyCount.textContent = String(quantity);
    qtyDown.disabled = quantity <= 1;
    qtyUp.disabled = quantity >= MAX_QUANTITY;
    describe();
    if (changed) rollQuantity(direction);
  };
  qtyDown.addEventListener('click', () => setQuantity(quantity - 1));
  qtyUp.addEventListener('click', () => setQuantity(quantity + 1));
  setQuantity(1);

  addToCart.addEventListener('click', () => {
    cart.add({ product, fit: fit.id, size, colour: colour.id, sketch: motifNow().id, quantity });
    addLabel.textContent = 'Added to cart';
    window.setTimeout(() => {
      addLabel.textContent = 'Add to cart';
    }, 1600);
    setQuantity(1);
  });

  /**
   * A shared link (`/?piece=…&sketch=…&colour=…&fit=…&size=…#wear`) opens with the choices it was sent with.
   * Anything missing or unknown keeps its default.
   */
  const applyLinkedChoices = (): void => {
    const link = new URLSearchParams(window.location.search);
    const piece = link.get('piece');
    if (piece === 'tee' || piece === 'hoodie') product = piece;
    const sketch = PICKER.findIndex((m) => m.id === link.get('sketch'));
    if (sketch >= 0) motifIdx = sketch;
    const chosenColour = COLOURS.find((c) => c.id === link.get('colour'));
    if (chosenColour) colour = chosenColour;
    const fits = PIECES[product].fits;
    fit = fits.find((f) => f.id === link.get('fit')) ?? (fits[0] as Fit);
    size = fit.sizes.find((label) => label === link.get('size')) ?? fit.usual;

    document.querySelectorAll<HTMLElement>('[data-product]').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.product === product));
    });
    radio(swatchBox, (b) => b === swatchBox.children[COLOURS.indexOf(colour)]);
    radio(thumbBox, (b) => b === thumbBox.children[motifIdx]);
  };

  // share: the system sheet where there is one, otherwise the product link is copied
  const shareLabel = must<HTMLElement>('#shareLabel');
  const shareProduct = must<HTMLButtonElement>('#shareProduct');
  const flashShare = (text: string): void => {
    shareLabel.textContent = text;
    window.setTimeout(() => {
      shareLabel.textContent = 'Share';
    }, 1600);
  };
  const shareCurrent = async (): Promise<void> => {
    const choices = new URLSearchParams({ piece: product, sketch: motifNow().id, colour: colour.id, fit: fit.id, size });
    const url = `${window.location.origin}/?${choices.toString()}#wear`;
    const data: ShareData = {
      title: 'Mythic Thread',
      text: `${PIECES[product].name} with the "${motifNow().title}" sketch, from Mythic Thread`,
      url,
    };
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(data);
        return;
      }
      await navigator.clipboard.writeText(url);
      flashShare('Link copied');
    } catch (err) {
      // closing the share sheet is not a failure
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('Could not share the piece', err);
      flashShare('Could not share');
    }
  };
  shareProduct.addEventListener('click', () => {
    void shareCurrent();
  });

  applyLinkedChoices();
  showFits();
  apply(false);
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
  const shopReady = loadShop();
  const platesReady = fonts.then(() => Promise.all(ARTWORKS.map((m) => buildPlate(m))));
  await Promise.all([fonts, runLoader()]);


  wireWhatsApp();
  initCtaHover();
  initFooterName();
  initMusic(must<HTMLButtonElement>('#musicToggle'), must<HTMLElement>('#top'));

  // smooth scroll
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis?.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  useSmoothScroller(lenis);

  // full-screen menu. Registered before the anchor handler so it closes first.
  const burger = must<HTMLButtonElement>('#burger');
  const menu = must<HTMLElement>('#menu');
  const burgerLabel = must<HTMLElement>('.nav__menu-label');
  document.querySelectorAll<HTMLElement>('[data-price]').forEach((el) => {
    el.textContent = formatStartingPrice(el.dataset.price === 'hoodie' ? 'hoodie' : 'tee', visitorCurrency());
  });
  let menuDrawn = false;
  const drawMenuPieces = (): void => {
    const motif = PRINTABLE[0];
    if (menuDrawn || !motif) return;
    menuDrawn = true;
    document.querySelectorAll<HTMLCanvasElement>('canvas[data-menu]').forEach((c) => {
      drawMockup(c, c.dataset.menu === 'hoodie' ? 'hoodie' : 'tee', motif, c.width).catch((err: unknown) =>
        console.error('Could not draw the menu preview', err),
      );
    });
  };
  const setMenu = (open: boolean): void => {
    if (open) drawMenuPieces();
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

  // the picker, once the sketches are in
  const initPicker = (plates: readonly HTMLCanvasElement[]): void => {
    void shopReady.then((shop) => {
      const cart = initCart(shop);
      if (shop.mode !== 'off') initWelcome();
      initConfigurator(new WearStage(must<HTMLCanvasElement>('#shirtCanvas')), plates, shop, cart);
    });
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
  };

  // nav hides on the way down, returns on the way up
  const nav = must<HTMLElement>('#nav');
  // the bar takes the colour of whatever it sits over, and marks where you are
  const spyLinks = document.querySelectorAll<HTMLAnchorElement>('.menu__list a[data-spy]');
  const themed = Array.from(document.querySelectorAll<HTMLElement>('[data-nav]'));
  themed.forEach((section, index) => {
    const isFooter = section.dataset.nav === 'dark';
    const enter = (): void => {
      nav.dataset.theme = section.dataset.nav ?? 'dark';
      spyLinks.forEach((l) => l.setAttribute('aria-current', String(l.dataset.spy === section.id)));
    };
    ScrollTrigger.create({
      trigger: section,
      // the footer is the last thing on the page, so it can never reach the top of the screen: it switches as it comes in
      start: isFooter ? 'top 85%' : 'top 64px',
      end: 'bottom 64px',
      onEnter: enter,
      onEnterBack: enter,
      // scrolling back up out of the footer hands the bar to the section above it
      onLeaveBack: isFooter
        ? () => {
            nav.dataset.theme = themed[index - 1]?.dataset.nav ?? 'hero';
          }
        : undefined,
    });
  });

  // the bar reads the section under its own line, so its colours are right however the page is scrolled
  let themeFrame = 0;
  const syncTheme = (): void => {
    themeFrame = 0;
    const line = 28;
    const under = themed.find((section) => {
      const r = section.getBoundingClientRect();
      return r.top <= line && r.bottom > line;
    });
    if (under?.dataset.nav) nav.dataset.theme = under.dataset.nav;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!themeFrame) themeFrame = window.requestAnimationFrame(syncTheme);
    },
    { passive: true },
  );
  syncTheme();

  // manifesto: words light up with the scroll (the italic phrases keep their italics)
  const manifesto = must<HTMLElement>('.manifesto__text');
  manifesto.setAttribute('aria-label', (manifesto.textContent ?? '').trim().replace(/\s+/g, ' '));
  const wrapWords = (text: string): string =>
    text
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0)
      .map((w) => `<span class="w" aria-hidden="true">${w}</span>`)
      .join(' ');
  manifesto.innerHTML = Array.from(manifesto.childNodes)
    .map((node) => {
      const text = node.textContent ?? '';
      if (node instanceof HTMLElement && node.tagName === 'EM') return ` <em>${wrapWords(text)}</em>`;
      // keep the space that sat next to an italic phrase, drop the rest
      const lead = /^\s/.test(text) ? ' ' : '';
      const trail = /\s$/.test(text) ? ' ' : '';
      return lead + wrapWords(text) + trail;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  gsap.to(manifesto.querySelectorAll('.w'), {
    opacity: 1,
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

  initCarousel(must<HTMLElement>('#carousel'), must<HTMLElement>('#track'), heroSketches(), reduced);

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
    .from('.carousel', { opacity: 0, y: 30, duration: 1.2, ease: 'power3.out' }, '-=1.2')
    .from('.nav', { y: -60, opacity: 0, duration: 1 }, '-=1.6');

  // once the sketches are in (and the curtain has had a moment), build the picker
  void Promise.all([platesReady, curtainGone])
    .then(([plates]) => {
      // a beat after the curtain: let the hero's first frames paint before the heavy work
      window.setTimeout(() => {
        initPicker(plates);
        performance.mark('scenes-ready');
      }, reduced ? 0 : 250);
    })
    .catch((err: unknown) => console.error('Sketches failed to load', err));
}

boot().catch((err: unknown) => {
  console.error(err);
  must<HTMLElement>('#preloader').style.display = 'none';
});
