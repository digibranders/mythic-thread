/** The cart drawer and checkout form. */
import { PICKER } from './art';
import { addLine, readCart, setQuantity, writeCart } from './cart';
import { drawMockup } from './mockup';
import { enhanceSelect } from './dropdown';
import { DETAIL_FIELDS, blankDetails, clearPending, clearSaved, detailsFrom, readSaved, stagePending, type Details } from './saved-details';
import { visitorCurrency } from './region';
import { cartTotal, currencyFor, formatMoney, shippingFor, toCents, unitPrice, welcomeDiscount, type CartLine, type Currency } from './pricing';
import { COLOURS, PIECES } from './products';
import { lockPageScroll } from './scroll-lock';

export type PayMode = 'mock' | 'sandbox' | 'production' | 'off';

export interface Shop {
  readonly mode: PayMode;
  readonly testPrices: boolean;
}

export interface CartUi {
  readonly add: (line: CartLine) => void;
}

const SDK_URL = 'https://sdk.cashfree.com/js/v3/cashfree.js';

type Cashfree = (options: { mode: 'sandbox' | 'production' }) => {
  checkout: (options: { paymentSessionId: string; redirectTarget: '_self' }) => void;
};

/** Ask the server whether payments are available. A site without the server part simply says no. */
export async function loadShop(): Promise<Shop> {
  const closed: Shop = { mode: 'off', testPrices: false };
  try {
    const response = await fetch('/api/config');
    if (!response.ok) return closed;
    const data = (await response.json()) as Partial<Shop>;
    return data.mode === 'mock' || data.mode === 'sandbox' || data.mode === 'production'
      ? { mode: data.mode, testPrices: data.testPrices === true }
      : closed;
  } catch {
    return closed;
  }
}

function loadCashfree(): Promise<Cashfree> {
  const ready = (): Cashfree | undefined => (window as unknown as { Cashfree?: Cashfree }).Cashfree;
  const existing = ready();
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.onload = () => {
      const sdk = ready();
      if (sdk) resolve(sdk);
      else reject(new Error('Cashfree did not load'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Cashfree did not load'));
    };
    document.head.append(script);
  });
}

function must<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing required element: ${selector}`);
  return el;
}

export function initCart(shop: Shop): CartUi {
  const root = must<HTMLElement>('#cart');
  const opener = must<HTMLButtonElement>('#cartOpen');
  const count = must<HTMLElement>('#cartCount');
  const list = must<HTMLUListElement>('#cartList');
  const empty = must<HTMLElement>('#cartEmpty');
  const summary = must<HTMLElement>('#cartSummary');
  const total = must<HTMLElement>('#cartTotal');
  const shippingCell = must<HTMLElement>('#cartShipping');
  const note = must<HTMLElement>('#cartNote');
  const toCheckout = must<HTMLButtonElement>('#toCheckout');
  const items = must<HTMLElement>('#cartItems');
  const checkoutTotal = must<HTMLElement>('#checkoutTotal');
  const payTotal = must<HTMLElement>('#payTotal');
  const orderSummary = must<HTMLElement>('#orderSummary');
  const form = must<HTMLFormElement>('#checkoutForm');
  const error = must<HTMLElement>('#formError');
  const pay = must<HTMLButtonElement>('#payButton');
  const country = must<HTMLSelectElement>('#country');
  const heading = must<HTMLElement>('#cart-h');

  const discountNote = must<HTMLElement>('#discountNote');
  const emailInput = must<HTMLInputElement>('#checkoutForm input[name="email"]');

  let lines = readCart();
  // the address last asked about, and whether the server said it gets the welcome discount
  let checkedEmail = '';
  let discounted = false;
  const currency = (): Currency => currencyFor(country.value);

  const money = (amount: number | null): string =>
    amount === null ? 'Price to be announced' : formatMoney(amount, currency());

  const quantityNow = (): number => lines.reduce((sum, l) => sum + l.quantity, 0);
  const title = (view: 'items' | 'checkout'): string => {
    if (view === 'checkout') return 'Delivery details';
    return quantityNow() > 0 ? `Cart (${quantityNow()})` : 'Cart';
  };

  const showView = (view: 'items' | 'checkout'): void => {
    items.hidden = view !== 'items';
    form.hidden = view !== 'checkout';
    heading.textContent = title(view);
    error.textContent = '';
    form.querySelector('.cart__scroll')?.scrollTo(0, 0);
  };

  const button = (label: string, text: string, className: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.setAttribute('aria-label', label);
    b.textContent = text;
    b.addEventListener('click', onClick);
    return b;
  };

  const element = (tag: 'p' | 'div' | 'span', className: string, text = ''): HTMLElement => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };

  const change = (next: CartLine[]): void => {
    lines = next;
    writeCart(lines);
    render();
  };

  const lineItem = (line: CartLine, i: number): HTMLLIElement => {
    const li = document.createElement('li');
    li.className = 'cart__line';
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = 240;
    thumb.setAttribute('aria-hidden', 'true');
    const motif = PICKER.find((a) => a.id === line.sketch);
    const colour = COLOURS.find((c) => c.id === line.colour);
    if (motif) {
      drawMockup(thumb, line.product, motif, 240, colour, line.fit).catch((err: unknown) => console.error('Could not draw the cart preview', err));
    }

    const piece = PIECES[line.product];
    const fit = piece.fits.length > 1 ? piece.fits.find((f) => f.id === line.fit)?.name : undefined;
    const unit = unitPrice(line.product, line.fit, line.size, currency(), shop.testPrices);

    const head = element('div', 'cart__row');
    head.append(element('p', 'cart__name', piece.name), element('p', 'cart__price', money(unit === null ? null : unit * line.quantity)));
    const details = element('p', 'cart__meta', [colour?.name, fit, `Size ${line.size}`].filter(Boolean).join(' · '));
    const sketch = element('p', 'cart__meta', motif?.title ?? '');

    const stepper = element('div', 'cart__stepper');
    stepper.append(
      button('One fewer', '−', 'cart__step', () => change(setQuantity(lines, i, line.quantity - 1))),
      element('span', 'cart__count', String(line.quantity)),
      button('One more', '+', 'cart__step', () => change(setQuantity(lines, i, line.quantity + 1))),
    );
    const controls = element('div', 'cart__row');
    controls.append(stepper, button(`Remove ${piece.name} from cart`, 'Remove', 'textlink', () => change(setQuantity(lines, i, 0))));

    const text = element('div', 'cart__text');
    text.append(head, details, sketch, controls);
    li.append(thumb, text);
    return li;
  };

  function render(): void {
    const quantity = quantityNow();
    count.textContent = String(quantity);
    count.hidden = quantity === 0;
    opener.setAttribute('aria-label', `Cart, ${quantity} ${quantity === 1 ? 'item' : 'items'}`);
    empty.hidden = lines.length > 0;
    summary.hidden = lines.length === 0;
    list.replaceChildren(...lines.map(lineItem));

    const sum = cartTotal(lines, currency(), shop.testPrices);
    // delivery in India is free; abroad the fee is added to what is paid
    const shipping = shippingFor(country.value, shop.testPrices);
    shippingCell.textContent = shipping === null ? 'To be announced' : shipping === 0 ? 'Free' : formatMoney(shipping, currency());
    const off = discounted && sum !== null ? welcomeDiscount(sum) : 0;
    const payable = sum === null || shipping === null ? null : toCents(sum - off + shipping);
    discountNote.textContent = off > 0 ? `You saved ${formatMoney(off, currency())} with your welcome discount` : '';
    const payableText = payable === null ? '' : formatMoney(payable, currency());
    total.textContent = money(sum);
    checkoutTotal.textContent = payTotal.textContent = payableText;
    const withShipping = shipping !== null && shipping > 0 ? ` including ${formatMoney(shipping, currency())} shipping` : '';
    const withDiscount = off > 0 ? ` after ${formatMoney(off, currency())} welcome discount` : '';
    orderSummary.textContent = `${quantity} ${quantity === 1 ? 'item' : 'items'}${payableText ? ` · ${payableText}${withShipping}${withDiscount}` : ''}`;
    heading.textContent = title(form.hidden ? 'items' : 'checkout');
    toCheckout.disabled = !(shop.mode !== 'off' && payable !== null && lines.length > 0);
    note.textContent = shop.testPrices
      ? 'Test mode: stand-in prices, no real money is taken.'
      : shop.mode === 'off'
        ? 'Online payment is not open yet. Please order on WhatsApp.'
        : '';
    if (lines.length === 0) showView('items');
  }

  /** Asks whether the address typed at checkout gets the welcome discount. The server decides again when paying. */
  async function refreshDiscount(): Promise<void> {
    const email = emailInput.value.trim().toLowerCase();
    if (email === checkedEmail) return;
    checkedEmail = email;
    let given = false;
    if (emailInput.validity.valid && email !== '') {
      try {
        const response = await fetch('/api/discount', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = (await response.json()) as { percent?: unknown };
        given = response.ok && typeof data.percent === 'number' && data.percent > 0;
      } catch (err) {
        console.error('Could not check the welcome discount', err);
        checkedEmail = '';
      }
    }
    // a slower answer for an address since changed is ignored
    if (email !== emailInput.value.trim().toLowerCase()) return;
    discounted = given;
    render();
  }
  emailInput.addEventListener('change', () => void refreshDiscount());

  let lastFocus: HTMLElement | null = null;
  let releaseScroll: (() => void) | null = null;
  const isOpen = (): boolean => root.classList.contains('is-open');
  const setOpen = (open: boolean): void => {
    if (open === isOpen()) return;
    root.classList.toggle('is-open', open);
    root.setAttribute('aria-hidden', String(!open));
    root.inert = !open;
    if (open) {
      releaseScroll = lockPageScroll();
      lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      showView('items');
      must<HTMLButtonElement>('#cartClose').focus({ preventScroll: true });
    } else {
      releaseScroll?.();
      releaseScroll = null;
      lastFocus?.focus({ preventScroll: true });
    }
  };

  root.inert = true;
  opener.addEventListener('click', () => setOpen(true));
  root.querySelectorAll('[data-cart-close]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
  toCheckout.addEventListener('click', () => {
    showView('checkout');
    showSaved();
    form.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
  });
  must<HTMLButtonElement>('#backToCart').addEventListener('click', () => showView('items'));
  must<HTMLButtonElement>('#cartShop').addEventListener('click', () => {
    setOpen(false);
    document.getElementById('wear')?.scrollIntoView({ behavior: 'smooth' });
  });
  enhanceSelect(country);
  country.addEventListener('change', render);

  // the details the shopper kept on this device, offered again at checkout
  const savedBox = must<HTMLElement>('#savedBox');
  const remember = must<HTMLInputElement>('#rememberDetails');
  const fillForm = (details: Details): void => {
    for (const field of DETAIL_FIELDS) {
      const el = form.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${field}"]`);
      if (el) el.value = details[field];
    }
    // the country drives the currency and the dropdown, so its change event is sent
    country.dispatchEvent(new Event('change'));
    void refreshDiscount();
  };
  const showSaved = (): void => {
    const saved = readSaved();
    savedBox.hidden = saved === null;
    remember.checked = saved !== null;
    if (saved) fillForm(saved);
  };
  must<HTMLButtonElement>('#useSaved').addEventListener('click', () => {
    const saved = readSaved();
    if (saved) fillForm(saved);
  });
  // a new buyer starts with the country their browser points to, so the price they see is the price they pay
  const startingCountry = (): string => (visitorCurrency() === 'INR' ? 'IN' : 'US');
  // until a buyer's saved details are shown, the country starts at the one their browser points to
  country.value = startingCountry();
  country.dispatchEvent(new Event('change'));
  must<HTMLButtonElement>('#useNew').addEventListener('click', () => fillForm(blankDetails(startingCountry())));
  must<HTMLButtonElement>('#forgetSaved').addEventListener('click', () => {
    clearSaved();
    clearPending();
    fillForm(blankDetails(startingCountry()));
    savedBox.hidden = true;
    remember.checked = false;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void submit();
  });

  async function submit(): Promise<void> {
    error.textContent = '';
    pay.disabled = true;
    try {
      const customer = Object.fromEntries(new FormData(form).entries());
      // kept only once the order page confirms the payment, and only if the shopper asked for it
      if (remember.checked) stagePending(detailsFrom(form));
      else clearPending();
      const response = await fetch('/api/create-order', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lines, customer }),
      });
      const data = (await response.json()) as { error?: string; mode?: PayMode; orderId?: string; paymentSessionId?: string | null };
      if (!response.ok || !data.orderId) {
        error.textContent = data.error ?? 'We could not start the payment. Please try again.';
        return;
      }
      if (data.mode === 'mock') {
        window.location.assign(`/order?order_id=${encodeURIComponent(data.orderId)}`);
        return;
      }
      if ((data.mode === 'sandbox' || data.mode === 'production') && data.paymentSessionId) {
        const cashfree = await loadCashfree();
        cashfree({ mode: data.mode }).checkout({ paymentSessionId: data.paymentSessionId, redirectTarget: '_self' });
      }
    } catch (err) {
      console.error(err);
      error.textContent = 'We could not reach the payment service. Please check your connection and try again.';
    } finally {
      pay.disabled = false;
    }
  }

  render();
  return {
    add: (line) => {
      change(addLine(lines, line));
      setOpen(true);
    },
  };
}
