/** The cart, kept in the browser so it survives a reload and the trip to the payment page. */
import { MAX_LINES, MAX_QUANTITY, parseLine, type CartLine } from './pricing';

const KEY = 'mythic-thread-cart';

const same = (a: CartLine, b: CartLine): boolean =>
  a.product === b.product && a.fit === b.fit && a.size === b.size && a.colour === b.colour && a.sketch === b.sketch;

export function readCart(): CartLine[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    // anything no longer sold is dropped rather than shown broken
    return Array.isArray(stored) ? stored.map(parseLine).filter((l): l is CartLine => l !== null) : [];
  } catch {
    return [];
  }
}

export function writeCart(lines: readonly CartLine[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // private windows can refuse storage: the cart then lasts as long as the page
  }
}

export function addLine(lines: readonly CartLine[], added: CartLine): CartLine[] {
  const at = lines.findIndex((l) => same(l, added));
  if (at === -1) return lines.length >= MAX_LINES ? [...lines] : [...lines, added];
  return lines.map((l, i) => (i === at ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + added.quantity) } : l));
}

/** A quantity of zero removes the line. */
export function setQuantity(lines: readonly CartLine[], index: number, quantity: number): CartLine[] {
  if (quantity < 1) return lines.filter((_, i) => i !== index);
  return lines.map((l, i) => (i === index ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l));
}
